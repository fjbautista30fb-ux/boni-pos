-- Sale returns / refunds.
--
-- A return takes some items of an existing sale back:
--   * stock goes back (stock_movement type 'sale_return')
--   * the sale is reduced: items removed/reduced, total_amount and total_cost
--     lowered (cost proportionally), so reports stay correct
--   * money: if the customer had paid more than the new total, the excess is
--     refunded. Cash sales pay it out of the drawer (cash type 'sale_return',
--     OUT); online sales just reduce amount_paid (refund handled outside the
--     app). Otherwise the customer's utang simply goes down.
-- The sale itself stays, with a sale_return history record.
-- delete_sale() is updated so deleting a partly-returned sale does not reverse
-- cash that was already refunded.

alter type public.cash_transaction_type add value if not exists 'sale_return';

alter table public.stock_movement drop constraint if exists stock_movement_type_check;
alter table public.stock_movement add constraint stock_movement_type_check
  check (type = any (array['initial','restock','sale','sale_void','adjustment','sale_return']));

create table if not exists public.sale_return (
  id bigint generated always as identity primary key,
  store_id bigint not null references public.store (id),
  -- No FK: the sale may be deleted later; the return history stays.
  transaction_id bigint not null,
  refund_value numeric not null check (refund_value >= 0),
  cash_refund numeric not null default 0 check (cash_refund >= 0),
  utang_reduced numeric not null default 0 check (utang_reduced >= 0),
  note text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public."user" (uuid) on delete set null
);

create table if not exists public.sale_return_item (
  id bigint generated always as identity primary key,
  return_id bigint not null references public.sale_return (id) on delete cascade,
  store_id bigint not null references public.store (id),
  product_id bigint references public.product (id),
  product_name text,
  quantity integer not null check (quantity > 0),
  price numeric not null
);

create index if not exists sale_return_store_created_idx on public.sale_return (store_id, created_at desc);
create index if not exists sale_return_transaction_idx on public.sale_return (transaction_id);
create index if not exists sale_return_created_by_idx on public.sale_return (created_by);
create index if not exists sale_return_item_return_idx on public.sale_return_item (return_id);
create index if not exists sale_return_item_store_idx on public.sale_return_item (store_id);
create index if not exists sale_return_item_product_idx on public.sale_return_item (product_id);

alter table public.sale_return enable row level security;
alter table public.sale_return_item enable row level security;

drop policy if exists "Access sale_return select" on public.sale_return;
create policy "Access sale_return select" on public.sale_return
  for select to authenticated using (private.is_store_member(store_id));
drop policy if exists "Access sale_return insert" on public.sale_return;
create policy "Access sale_return insert" on public.sale_return
  for insert to authenticated with check (private.is_store_member(store_id));

drop policy if exists "Access sale_return_item select" on public.sale_return_item;
create policy "Access sale_return_item select" on public.sale_return_item
  for select to authenticated using (private.is_store_member(store_id));
drop policy if exists "Access sale_return_item insert" on public.sale_return_item;
create policy "Access sale_return_item insert" on public.sale_return_item
  for insert to authenticated with check (private.is_store_member(store_id));

-- ---------------------------------------------------------------------------
-- create_sale_return
-- p_items: [{"product_id": 1, "quantity": 2}, ...]  (quantity to take back)
-- ---------------------------------------------------------------------------
create or replace function public.create_sale_return(
  p_store_id       bigint,
  p_transaction_id bigint,
  p_items          jsonb,
  p_note           text default null
) returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_tx          record;
  v_item        record;
  v_line        record;
  v_product     record;
  v_remaining   integer;
  v_take        integer;
  v_return_id   bigint;
  v_value       numeric := 0;
  v_cost_off    numeric := 0;
  v_new_total   numeric;
  v_new_cost    numeric;
  v_new_paid    numeric;
  v_excess      numeric := 0;
  v_cash_refund numeric := 0;
  v_old_owed    numeric;
  v_new_owed    numeric;
  v_new_qty     integer;
  v_status      public.payment_status;
  v_rows        jsonb := '[]'::jsonb;
  v_today       date := (now() at time zone 'Asia/Manila')::date;
begin
  if not private.is_store_member(p_store_id) then
    raise exception 'You do not have access to this store';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 then
    raise exception 'Select at least one item to return';
  end if;

  select id, total_amount, total_cost, amount_paid, payment_mode
  into v_tx
  from public.transaction
  where id = p_transaction_id and store_id = p_store_id
  for update;

  if not found then
    raise exception 'Sale not found';
  end if;

  -- Take the items back, line by line.
  for v_item in
    select (e->>'product_id')::bigint as product_id,
           sum((e->>'quantity')::numeric) as quantity
    from jsonb_array_elements(p_items) e
    group by 1
    order by 1
  loop
    if v_item.quantity is null or v_item.quantity <= 0
       or v_item.quantity <> trunc(v_item.quantity) then
      raise exception 'Return quantity must be a whole number above 0';
    end if;

    v_remaining := v_item.quantity::int;

    select id, name into v_product
    from public.product
    where id = v_item.product_id and store_id = p_store_id
    for update;

    if not found then
      raise exception 'Product not found in store';
    end if;

    for v_line in
      select id, quantity, price
      from public.transaction_item
      where transaction_id = p_transaction_id and product_id = v_item.product_id
      order by id
    loop
      exit when v_remaining <= 0;
      v_take := least(v_remaining, v_line.quantity);

      v_value := v_value + v_take * v_line.price;

      v_rows := v_rows || jsonb_build_array(jsonb_build_object(
        'product_id', v_item.product_id, 'product_name', v_product.name,
        'quantity', v_take, 'price', v_line.price));

      if v_take = v_line.quantity then
        delete from public.transaction_item where id = v_line.id;
      else
        update public.transaction_item set quantity = quantity - v_take where id = v_line.id;
      end if;

      v_remaining := v_remaining - v_take;
    end loop;

    if v_remaining > 0 then
      raise exception 'Cannot return more "%" than was sold on this sale', v_product.name;
    end if;

    update public.product
    set stock_qty = stock_qty + v_item.quantity::int
    where id = v_item.product_id and store_id = p_store_id
    returning stock_qty into v_new_qty;

    insert into public.stock_movement
      (product_id, store_id, type, quantity, balance_after, reference_type, reference_id, note)
    values
      (v_item.product_id, p_store_id, 'sale_return', v_item.quantity::int, v_new_qty,
       'sale', p_transaction_id, 'Return for sale #' || p_transaction_id);
  end loop;

  if v_value <= 0 then
    raise exception 'Nothing to return';
  end if;

  -- Reduce the sale. Cost is taken off in proportion to the value returned
  -- (the sale only stores a total cost, not a cost per line).
  v_new_total := greatest(0, v_tx.total_amount - v_value);
  v_cost_off  := case when v_tx.total_amount > 0
                      then round(v_tx.total_cost * least(v_value, v_tx.total_amount) / v_tx.total_amount, 2)
                      else 0 end;
  v_new_cost  := greatest(0, v_tx.total_cost - v_cost_off);

  v_old_owed := greatest(0, v_tx.total_amount - v_tx.amount_paid);
  v_new_paid := v_tx.amount_paid;

  if v_tx.amount_paid > v_new_total then
    v_excess   := v_tx.amount_paid - v_new_total;
    v_new_paid := v_new_total;
    if v_tx.payment_mode = 'Cash' then
      v_cash_refund := v_excess;
    end if;
  end if;

  v_new_owed := greatest(0, v_new_total - v_new_paid);

  v_status := case
    when v_new_total - v_new_paid <= 0 then 'Paid'
    when v_new_paid <= 0 then 'Unpaid'
    else 'Partial'
  end;

  update public.transaction
  set total_amount = v_new_total,
      total_cost = v_new_cost,
      amount_paid = v_new_paid,
      payment_status = v_status
  where id = p_transaction_id;

  if v_cash_refund > 0 then
    insert into public.cash_transaction (store_id, type, direction, amount, date, note)
    values (p_store_id, 'sale_return', 'OUT', v_cash_refund, v_today,
            'Return for sale #' || p_transaction_id);
  end if;

  -- The return record is append-only, so it is written once, with final figures.
  insert into public.sale_return
    (store_id, transaction_id, refund_value, cash_refund, utang_reduced, note)
  values
    (p_store_id, p_transaction_id, v_value, v_cash_refund,
     greatest(0, v_old_owed - v_new_owed), nullif(btrim(p_note), ''))
  returning id into v_return_id;

  insert into public.sale_return_item
    (return_id, store_id, product_id, product_name, quantity, price)
  select v_return_id, p_store_id, r.product_id, r.product_name, r.quantity, r.price
  from jsonb_to_recordset(v_rows)
    as r(product_id bigint, product_name text, quantity integer, price numeric);

  return v_return_id;
end;
$$;

revoke all on function public.create_sale_return(bigint, bigint, jsonb, text) from public, anon;
grant execute on function public.create_sale_return(bigint, bigint, jsonb, text) to authenticated;

-- ---------------------------------------------------------------------------
-- delete_sale: same as before, but the cash taken back is net of cash already
-- refunded through returns on this sale.
-- ---------------------------------------------------------------------------
create or replace function public.delete_sale(p_store_id bigint, p_transaction_id bigint)
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_row   record;
  v_new   integer;
  v_cash  numeric;
  v_back  numeric;
  v_today date := (now() at time zone 'Asia/Manila')::date;
begin
  if not private.is_store_member(p_store_id) then
    raise exception 'You do not have access to this store';
  end if;

  perform 1 from public.transaction
  where id = p_transaction_id and store_id = p_store_id
  for update;

  if not found then
    raise exception 'Sale not found';
  end if;

  if exists (
    select 1 from public.payment_allocation where transaction_id = p_transaction_id
  ) then
    raise exception 'Undo the customer payments applied to this sale first';
  end if;

  for v_row in
    select product_id, sum(quantity)::int as qty
    from public.transaction_item
    where transaction_id = p_transaction_id
      and product_id is not null and quantity > 0
    group by product_id
    order by product_id
  loop
    update public.product
    set stock_qty = stock_qty + v_row.qty
    where id = v_row.product_id and store_id = p_store_id
    returning stock_qty into v_new;

    if found then
      insert into public.stock_movement
        (product_id, store_id, type, quantity, balance_after, reference_type, reference_id, note)
      values
        (v_row.product_id, p_store_id, 'sale_void', v_row.qty, v_new,
         'sale', p_transaction_id, 'Sale #' || p_transaction_id || ' deleted');
    end if;
  end loop;

  -- Take back the cash this sale put in the drawer, minus what returns already paid out.
  select coalesce(sum(amount), 0) into v_cash
  from public.cash_transaction
  where store_id = p_store_id and type = 'sale' and direction = 'IN'
    and note = 'POS sale #' || p_transaction_id;

  select coalesce(sum(amount), 0) into v_back
  from public.cash_transaction
  where store_id = p_store_id and type = 'sale_return' and direction = 'OUT'
    and note = 'Return for sale #' || p_transaction_id;

  v_cash := greatest(0, v_cash - v_back);

  if v_cash > 0 then
    insert into public.cash_transaction (store_id, type, direction, amount, date, note)
    values (p_store_id, 'sale_void', 'OUT', v_cash, v_today,
            'Voided POS sale #' || p_transaction_id);
  end if;

  delete from public.transaction_item where transaction_id = p_transaction_id;
  delete from public.transaction
  where id = p_transaction_id and store_id = p_store_id;

  return p_transaction_id;
end;
$$;
