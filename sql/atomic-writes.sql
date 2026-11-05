-- OUTDATED in places: see live-functions.sql for the current definitions in the live database.
-- Atomic writes (hardening #1). NOT yet applied: run in the Supabase SQL editor.
--
-- Each function replaces a multi-step server action that could stop halfway
-- (e.g. "stock in saved, but cash ledger failed"). A plpgsql function runs in
-- ONE transaction: any `raise exception` rolls back everything it did.
--
-- All functions are SECURITY INVOKER: they run as the signed-in user, so the
-- RLS policies from multi-store.sql still decide what that user may touch.
-- They also lock the product / sale rows they change (FOR UPDATE), so two
-- people selling the last item at the same moment no longer overwrite each
-- other's stock.
--
-- Dates use Philippine time (Asia/Manila), matching lib/admin/filters.ts.
--
-- Behaviour kept identical to the old server actions, including: no stock
-- movement row for sales, and no cash reversal when a sale is deleted.

-- ---------------------------------------------------------------------------
-- create_sale
-- p_items: [{"product_id": 1, "quantity": 2, "price": 15.5}, ...]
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

  -- Pass 2: items + stock.
  for v_item in
    select (e->>'product_id')::bigint as product_id,
           (e->>'quantity')::numeric  as quantity,
           (e->>'price')::numeric     as price
    from jsonb_array_elements(p_items) e
  loop
    insert into public.transaction_item (transaction_id, product_id, quantity, price)
    values (v_tx, v_item.product_id, v_item.quantity::smallint, v_item.price);

    update public.product
    set stock_qty = greatest(0, stock_qty - v_item.quantity::int)
    where id = v_item.product_id and store_id = p_store_id;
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
-- delete_sale: puts the stock back, removes items and the sale.
-- ---------------------------------------------------------------------------
create or replace function public.delete_sale(
  p_store_id       bigint,
  p_transaction_id bigint
) returns bigint
language plpgsql
set search_path = ''
as $$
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

  update public.product p
  set stock_qty = p.stock_qty + i.qty
  from (
    select product_id, sum(quantity)::int as qty
    from public.transaction_item
    where transaction_id = p_transaction_id
      and product_id is not null and quantity > 0
    group by product_id
  ) i
  where p.id = i.product_id and p.store_id = p_store_id;

  delete from public.transaction_item where transaction_id = p_transaction_id;
  delete from public.transaction
  where id = p_transaction_id and store_id = p_store_id;

  return p_transaction_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- create_stock_in
-- Owners only: stock in spends owner cash, so admin cannot record it.
-- p_store_id: the seller's active store.
-- p_lines: [{"product_id": 1, "qty": 10, "unit_cost": 8.5}, ...]
-- Returns the new stock_in ids, in line order.
-- ---------------------------------------------------------------------------
create or replace function public.create_stock_in(
  p_store_id bigint,
  p_date     date,
  p_lines    jsonb
) returns bigint[]
language plpgsql
set search_path = ''
as $$
declare
  v_ids     bigint[] := '{}';
  v_line    record;
  v_product record;
  v_id      bigint;
  v_new_qty integer;
  v_store   record;
begin
  if not private.is_store_member(p_store_id) then
    raise exception 'You do not have access to this store';
  end if;

  if p_date is null then
    raise exception 'Date is required';
  end if;

  if p_lines is null or jsonb_typeof(p_lines) <> 'array'
     or jsonb_array_length(p_lines) = 0 then
    raise exception 'Add at least one product with quantity';
  end if;

  for v_line in
    select (e->>'product_id')::bigint as product_id,
           (e->>'qty')::numeric       as qty,
           (e->>'unit_cost')::numeric as unit_cost
    from jsonb_array_elements(p_lines) e
  loop
    if v_line.qty is null or v_line.qty < 1 or v_line.qty <> trunc(v_line.qty) then
      raise exception 'Quantity must be a whole number of at least 1';
    end if;
    if v_line.unit_cost is null or v_line.unit_cost < 0 then
      raise exception 'Cost must be 0 or greater';
    end if;

    select id, store_id into v_product
    from public.product
    where id = v_line.product_id
      and is_active = true
      and store_id = p_store_id
    for update;

    if not found then
      raise exception 'Product not found for id %', v_line.product_id;
    end if;

    insert into public.stock_in (store_id, product_id, qty, unit_cost, stock_in_date)
    values (v_product.store_id, v_product.id, v_line.qty::int, v_line.unit_cost, p_date)
    returning id into v_id;

    update public.product
    set stock_qty = stock_qty + v_line.qty::int, cost = v_line.unit_cost
    where id = v_product.id
    returning stock_qty into v_new_qty;

    insert into public.stock_movement
      (product_id, store_id, type, quantity, balance_after, reference_type, reference_id)
    values
      (v_product.id, v_product.store_id, 'restock', v_line.qty::int, v_new_qty, 'stock_in', v_id);

    v_ids := v_ids || v_id;
  end loop;

  -- One cash OUT entry per store for this batch.
  for v_store in
    select s.store_id, sum(s.total) as total, count(*) as n
    from public.stock_in s
    where s.id = any (v_ids)
    group by s.store_id
  loop
    if v_store.total > 0 then
      insert into public.cash_transaction (store_id, type, direction, amount, date, note)
      values (v_store.store_id, 'stock_in', 'OUT', v_store.total, p_date,
              'Stock in (' || v_store.n || case when v_store.n = 1 then ' item)' else ' items)' end);
    end if;
  end loop;

  return v_ids;
end;
$$;

-- ---------------------------------------------------------------------------
-- create_stock_adjustment
-- p_lines: [{"product_id": 1, "actual_qty": 7}, ...]  (previous qty is read
-- from the database, never trusted from the client).
-- Lines whose actual qty equals the current stock are skipped.
-- ---------------------------------------------------------------------------
create or replace function public.create_stock_adjustment(
  p_store_id bigint,
  p_date     date,
  p_reason   text,
  p_lines    jsonb
) returns bigint[]
language plpgsql
set search_path = ''
as $$
declare
  v_ids     bigint[] := '{}';
  v_line    record;
  v_product record;
  v_id      bigint;
  v_reason  text := btrim(coalesce(p_reason, ''));
begin
  if not private.is_store_member(p_store_id) then
    raise exception 'You do not have access to this store';
  end if;

  if p_date is null then
    raise exception 'Date is required';
  end if;
  if v_reason = '' then
    raise exception 'Reason is required';
  end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array'
     or jsonb_array_length(p_lines) = 0 then
    raise exception 'Add at least one product with a stock difference';
  end if;

  for v_line in
    select (e->>'product_id')::bigint as product_id,
           (e->>'actual_qty')::numeric as actual_qty
    from jsonb_array_elements(p_lines) e
  loop
    if v_line.actual_qty is null or v_line.actual_qty < 0
       or v_line.actual_qty <> trunc(v_line.actual_qty) then
      raise exception 'Actual stock must be a whole number of 0 or more';
    end if;

    select id, store_id, stock_qty into v_product
    from public.product
    where id = v_line.product_id
      and is_active = true
      and store_id = p_store_id
    for update;

    if not found then
      raise exception 'Product not found for id %', v_line.product_id;
    end if;

    if v_line.actual_qty::int = v_product.stock_qty then
      continue;
    end if;

    insert into public.stock_adjustment
      (store_id, product_id, previous_qty, actual_qty, reason, stock_adjustment_date)
    values
      (v_product.store_id, v_product.id, v_product.stock_qty,
       v_line.actual_qty::int, v_reason, p_date)
    returning id into v_id;

    update public.product
    set stock_qty = v_line.actual_qty::int
    where id = v_product.id;

    insert into public.stock_movement
      (product_id, store_id, type, quantity, balance_after, reference_type, reference_id, note)
    values
      (v_product.id, v_product.store_id, 'adjustment',
       v_line.actual_qty::int - v_product.stock_qty, v_line.actual_qty::int,
       'stock_adjustment', v_id, v_reason);

    v_ids := v_ids || v_id;
  end loop;

  if array_length(v_ids, 1) is null then
    raise exception 'No stock changes to save';
  end if;

  return v_ids;
end;
$$;

-- ---------------------------------------------------------------------------
-- collect_payment: applies a customer payment to their oldest open sales.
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

  -- Lock this customer's sales so two payments can't double-apply.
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
-- create_expense: the expense and its cash-ledger OUT entry, together.
-- ---------------------------------------------------------------------------
create or replace function public.create_expense(
  p_store_id bigint,
  p_amount   numeric,
  p_note     text,
  p_date     date
) returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_id   bigint;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not private.is_store_member(p_store_id) then
    raise exception 'You do not have access to this store';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Amount must be greater than 0';
  end if;
  if p_date is null then
    raise exception 'Date is required';
  end if;

  insert into public.expense (store_id, amount, note, expense_date)
  values (p_store_id, p_amount, v_note, p_date)
  returning id into v_id;

  insert into public.cash_transaction (store_id, type, direction, amount, date, note)
  values (p_store_id, 'expense', 'OUT', p_amount, p_date,
          coalesce(v_note, 'Expense #' || v_id));

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Only signed-in users may call these through /rest/v1/rpc.
-- ---------------------------------------------------------------------------
revoke execute on function public.create_sale(bigint, bigint, numeric, public.payment_mode, jsonb) from public, anon;
revoke execute on function public.delete_sale(bigint, bigint) from public, anon;
revoke execute on function public.create_stock_in(bigint, date, jsonb) from public, anon;
revoke execute on function public.create_stock_adjustment(bigint, date, text, jsonb) from public, anon;
revoke execute on function public.collect_payment(bigint, bigint, numeric) from public, anon;
revoke execute on function public.create_expense(bigint, numeric, text, date) from public, anon;

grant execute on function public.create_sale(bigint, bigint, numeric, public.payment_mode, jsonb) to authenticated;
grant execute on function public.delete_sale(bigint, bigint) to authenticated;
grant execute on function public.create_stock_in(bigint, date, jsonb) to authenticated;
grant execute on function public.create_stock_adjustment(bigint, date, text, jsonb) to authenticated;
grant execute on function public.collect_payment(bigint, bigint, numeric) to authenticated;
grant execute on function public.create_expense(bigint, numeric, text, date) to authenticated;
