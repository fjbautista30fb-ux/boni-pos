-- Data integrity fixes. NOT yet applied: run in the Supabase SQL editor.
--
--  1. Deleting a sale / an expense, or undoing a customer payment, now adds a
--     dated "voided" cash-ledger entry (the original row stays, so past days'
--     balances and the audit trail don't change).
--  2. Sales and sale deletions are written to stock history
--     (stock_movement types 'sale' and 'sale_void').
--  3. Undo payment works: payment_allocation table (it was never created)
--     records which sales each payment paid. Payments recorded BEFORE this
--     file have no allocations and cannot be undone.
--  4. A sale that has customer payments applied cannot be deleted until those
--     payments are undone.
--
-- Owners only (private.is_store_member), like the rest of the money tables.

-- ---------------------------------------------------------------------------
-- New cash-ledger entry types for reversals. They only matter at runtime, so
-- they are safe to add in the same run as the functions below.
-- ---------------------------------------------------------------------------
alter type public.cash_transaction_type add value if not exists 'sale_void';
alter type public.cash_transaction_type add value if not exists 'expense_void';
alter type public.cash_transaction_type add value if not exists 'credit_payment_void';

-- ---------------------------------------------------------------------------
-- payment_allocation
-- ---------------------------------------------------------------------------
create table if not exists public.payment_allocation (
  id             bigint generated always as identity primary key,
  payment_id     bigint not null references public.payments (id) on delete cascade,
  transaction_id bigint not null references public.transaction (id),
  store_id       bigint not null references public.store (id),
  amount         numeric(12, 2) not null check (amount > 0),
  created_at     timestamptz not null default now()
);

create index if not exists payment_allocation_payment_idx
  on public.payment_allocation (payment_id);
create index if not exists payment_allocation_transaction_idx
  on public.payment_allocation (transaction_id);
create index if not exists payment_allocation_store_idx
  on public.payment_allocation (store_id);

alter table public.payment_allocation enable row level security;

drop policy if exists "Members select payment_allocation" on public.payment_allocation;
drop policy if exists "Members insert payment_allocation" on public.payment_allocation;
drop policy if exists "Members delete payment_allocation" on public.payment_allocation;

create policy "Members select payment_allocation" on public.payment_allocation
  for select to authenticated using (private.is_store_member(store_id));
create policy "Members insert payment_allocation" on public.payment_allocation
  for insert to authenticated with check (private.is_store_member(store_id));
create policy "Members delete payment_allocation" on public.payment_allocation
  for delete to authenticated using (private.is_store_member(store_id));

drop policy if exists "Members delete payments" on public.payments;
create policy "Members delete payments" on public.payments
  for delete to authenticated using (private.is_store_member(store_id));

-- ---------------------------------------------------------------------------
-- create_sale: now also writes stock history ('sale').
-- ---------------------------------------------------------------------------
create or replace function public.create_sale(
  p_store_id    bigint,
  p_customer_id bigint,
  p_amount_paid numeric,
  p_payment_mode public.payment_mode,
  p_items       jsonb
) returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_total   numeric := 0;
  v_cost    numeric := 0;
  v_status  public.payment_status;
  v_tx      bigint;
  v_item    record;
  v_product record;
  v_before  integer;
  v_after   integer;
  v_today   date := (now() at time zone 'Asia/Manila')::date;
begin
  if not private.is_store_member(p_store_id) then
    raise exception 'You do not have access to this store';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 then
    raise exception 'Cart is empty';
  end if;

  if p_amount_paid is null or p_amount_paid < 0 then
    raise exception 'Invalid amount paid';
  end if;

  if p_payment_mode is null then
    raise exception 'Payment mode is required';
  end if;

  -- Pass 1: validate every line, lock the products, total it up.
  for v_item in
    select (e->>'product_id')::bigint as product_id,
           (e->>'quantity')::numeric  as quantity,
           (e->>'price')::numeric     as price
    from jsonb_array_elements(p_items) e
  loop
    if v_item.quantity is null or v_item.quantity <= 0
       or v_item.quantity <> trunc(v_item.quantity) then
      raise exception 'Invalid item quantity';
    end if;
    if v_item.price is null or v_item.price < 0 then
      raise exception 'Invalid item price';
    end if;

    select id, cost into v_product
    from public.product
    where id = v_item.product_id and store_id = p_store_id and is_active = true
    for update;

    if not found then
      raise exception 'Product not found in store';
    end if;

    v_total := v_total + v_item.price * v_item.quantity;
    v_cost  := v_cost + v_product.cost * v_item.quantity;
  end loop;

  if p_amount_paid = 0 then
    if p_payment_mode <> 'Credit' then
      raise exception 'Payment mode does not match amount paid';
    end if;
  elsif p_payment_mode not in ('Cash', 'Online') then
    raise exception 'Payment mode does not match amount paid';
  end if;

  v_status := case
    when p_amount_paid <= 0       then 'Unpaid'
    when p_amount_paid < v_total  then 'Partial'
    else 'Paid'
  end;

  if v_status <> 'Paid' and p_customer_id is null then
    raise exception 'Select a customer for utang or partial payment';
  end if;

  if p_customer_id is not null and not exists (
    select 1 from public.customer
    where id = p_customer_id and store_id = p_store_id
  ) then
    raise exception 'Customer not found';
  end if;

  insert into public.transaction (
    store_id, customer_id, total_amount, total_cost,
    amount_paid, payment_mode, payment_status
  ) values (
    p_store_id, p_customer_id, v_total, v_cost,
    p_amount_paid, p_payment_mode, v_status
  ) returning id into v_tx;

  -- Pass 2: items, stock, stock history.
  for v_item in
    select (e->>'product_id')::bigint as product_id,
           (e->>'quantity')::numeric  as quantity,
           (e->>'price')::numeric     as price
    from jsonb_array_elements(p_items) e
  loop
    insert into public.transaction_item (transaction_id, product_id, quantity, price)
    values (v_tx, v_item.product_id, v_item.quantity::smallint, v_item.price);

    select stock_qty into v_before
    from public.product
    where id = v_item.product_id and store_id = p_store_id;

    v_after := greatest(0, v_before - v_item.quantity::int);

    update public.product
    set stock_qty = v_after
    where id = v_item.product_id and store_id = p_store_id;

    -- Stock never goes below 0, so log what actually left the shelf.
    if v_before > v_after then
      insert into public.stock_movement
        (product_id, store_id, type, quantity, balance_after, reference_type, reference_id, note)
      values
        (v_item.product_id, p_store_id, 'sale', v_after - v_before, v_after,
         'sale', v_tx, 'POS sale #' || v_tx);
    end if;
  end loop;

  if p_payment_mode = 'Cash' and v_status in ('Paid', 'Partial') and p_amount_paid > 0 then
    insert into public.cash_transaction (store_id, type, direction, amount, date, note)
    values (p_store_id, 'sale', 'IN', least(p_amount_paid, v_total), v_today,
            'POS sale #' || v_tx);
  end if;

  return v_tx;
end;
$$;

-- ---------------------------------------------------------------------------
-- delete_sale: stock back (+ 'sale_void' history), cash taken back, sale gone.
-- ---------------------------------------------------------------------------
create or replace function public.delete_sale(
  p_store_id       bigint,
  p_transaction_id bigint
) returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_row   record;
  v_new   integer;
  v_cash  numeric;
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

  -- Take back the cash this sale put in the drawer (if any).
  select coalesce(sum(amount), 0) into v_cash
  from public.cash_transaction
  where store_id = p_store_id and type = 'sale' and direction = 'IN'
    and note = 'POS sale #' || p_transaction_id;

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

-- ---------------------------------------------------------------------------
-- collect_payment: now records which sales the payment paid (for undo).
-- ---------------------------------------------------------------------------
create or replace function public.collect_payment(
  p_store_id    bigint,
  p_customer_id bigint,
  p_amount      numeric
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_owed       numeric;
  v_applied    numeric;
  v_remaining  numeric;
  v_payment_id bigint;
  v_sale       record;
  v_chunk      numeric;
  v_next_paid  numeric;
  v_today      date := (now() at time zone 'Asia/Manila')::date;
begin
  if not private.is_store_member(p_store_id) then
    raise exception 'You do not have access to this store';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Amount must be greater than 0';
  end if;

  if not exists (
    select 1 from public.customer
    where id = p_customer_id and store_id = p_store_id
  ) then
    raise exception 'Customer not found';
  end if;

  perform id from public.transaction
  where store_id = p_store_id and customer_id = p_customer_id
  order by id
  for update;

  select coalesce(sum(greatest(0, total_amount - amount_paid)), 0)
  into v_owed
  from public.transaction
  where store_id = p_store_id and customer_id = p_customer_id;

  if v_owed <= 0 then
    raise exception 'This customer has no outstanding utang';
  end if;

  v_applied   := least(p_amount, v_owed);
  v_remaining := v_applied;

  insert into public.payments (customer_id, store_id, amount)
  values (p_customer_id, p_store_id, v_applied)
  returning id into v_payment_id;

  for v_sale in
    select id, total_amount, amount_paid
    from public.transaction
    where store_id = p_store_id and customer_id = p_customer_id
      and total_amount - amount_paid > 0
    order by created_at, id
  loop
    exit when v_remaining <= 0;

    v_chunk     := least(v_remaining, v_sale.total_amount - v_sale.amount_paid);
    v_next_paid := v_sale.amount_paid + v_chunk;

    update public.transaction
    set amount_paid = v_next_paid,
        payment_status = case
          when v_sale.total_amount - v_next_paid <= 0 then 'Paid'
          when v_next_paid <= 0 then 'Unpaid'
          else 'Partial'
        end::public.payment_status
    where id = v_sale.id;

    insert into public.payment_allocation (payment_id, transaction_id, store_id, amount)
    values (v_payment_id, v_sale.id, p_store_id, v_chunk);

    v_remaining := v_remaining - v_chunk;
  end loop;

  insert into public.cash_transaction (store_id, type, direction, amount, date, note)
  values (p_store_id, 'credit_payment', 'IN', v_applied, v_today,
          'Customer payment #' || v_payment_id);

  return jsonb_build_object(
    'payment_id', v_payment_id,
    'applied', v_applied,
    'remaining_owed', greatest(0, v_owed - v_applied)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- void_payment: undo a customer payment (sales go back to owing, cash is taken back).
-- Returns the amount that was undone.
-- ---------------------------------------------------------------------------
create or replace function public.void_payment(
  p_store_id   bigint,
  p_payment_id bigint
) returns numeric
language plpgsql
set search_path = ''
as $$
declare
  v_alloc  record;
  v_sale   record;
  v_next   numeric;
  v_amount numeric;
  v_any    boolean := false;
  v_today  date := (now() at time zone 'Asia/Manila')::date;
begin
  if not private.is_store_member(p_store_id) then
    raise exception 'You do not have access to this store';
  end if;

  if not exists (
    select 1 from public.payments
    where id = p_payment_id and store_id = p_store_id
  ) then
    raise exception 'Payment not found';
  end if;

  -- Claim the allocations (a second, simultaneous undo finds none and stops).
  for v_alloc in
    with removed as (
      delete from public.payment_allocation
      where payment_id = p_payment_id and store_id = p_store_id
      returning transaction_id, amount
    )
    select transaction_id, sum(amount) as amt
    from removed
    group by transaction_id
    order by transaction_id
  loop
    v_any := true;

    select total_amount, amount_paid into v_sale
    from public.transaction
    where id = v_alloc.transaction_id and store_id = p_store_id
    for update;

    if not found then
      raise exception 'Could not load sale #% to undo the payment', v_alloc.transaction_id;
    end if;

    v_next := greatest(0, v_sale.amount_paid - v_alloc.amt);

    update public.transaction
    set amount_paid = v_next,
        payment_status = case
          when v_sale.total_amount - v_next <= 0 then 'Paid'
          when v_next <= 0 then 'Unpaid'
          else 'Partial'
        end::public.payment_status
    where id = v_alloc.transaction_id;
  end loop;

  if not v_any then
    raise exception 'This payment cannot be undone (it was recorded before undo support, or was already undone)';
  end if;

  delete from public.payments
  where id = p_payment_id and store_id = p_store_id
  returning amount into v_amount;

  if not found then
    raise exception 'Payment not found';
  end if;

  insert into public.cash_transaction (store_id, type, direction, amount, date, note)
  values (p_store_id, 'credit_payment_void', 'OUT', v_amount, v_today,
          'Voided customer payment #' || p_payment_id);

  return v_amount;
end;
$$;

-- ---------------------------------------------------------------------------
-- delete_expense: removes the expense and gives its cash back to the drawer.
-- ---------------------------------------------------------------------------
create or replace function public.delete_expense(
  p_store_id bigint,
  p_id       bigint
) returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_amount numeric;
  v_today  date := (now() at time zone 'Asia/Manila')::date;
begin
  if not private.is_store_member(p_store_id) then
    raise exception 'You do not have access to this store';
  end if;

  delete from public.expense
  where id = p_id and store_id = p_store_id
  returning amount into v_amount;

  if not found then
    raise exception 'Expense not found';
  end if;

  insert into public.cash_transaction (store_id, type, direction, amount, date, note)
  values (p_store_id, 'expense_void', 'IN', v_amount, v_today,
          'Voided expense #' || p_id);

  return p_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants (new functions; CREATE OR REPLACE keeps the old ones' grants).
-- ---------------------------------------------------------------------------
revoke execute on function public.void_payment(bigint, bigint) from public, anon;
revoke execute on function public.delete_expense(bigint, bigint) from public, anon;
grant execute on function public.void_payment(bigint, bigint) to authenticated;
grant execute on function public.delete_expense(bigint, bigint) to authenticated;
