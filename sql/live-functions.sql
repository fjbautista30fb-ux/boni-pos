-- SNAPSHOT of every function in the LIVE database (schemas: private, public),
-- taken 2026-11-06 with pg_get_functiondef. This is the source of truth.
--
-- Older files (atomic-writes.sql, data-integrity*.sql, multi-store.sql) are the
-- history of how these were built and are out of date in places, e.g. the live
-- delete_sale / delete_expense / void_payment write *_void cash entries and the
-- live create_sale logs stock movements and checks stock.
--
-- NOTE: delete_sale below is superseded by the version in sale-returns.sql
-- (it nets out cash already refunded through returns). Apply sale-returns.sql
-- after this file; it also creates create_sale_return and the return tables.
--
-- Re-apply order for a fresh project: tables + RLS (multi-store.sql etc.),
-- then this file, then sale-returns.sql, record-cash-movement.sql,
-- cash-count.sql and cash-shift.sql.
-- Execute grants (revoke from public/anon, grant to authenticated) for the
-- public.* functions are in atomic-writes.sql, record-cash-movement.sql and
-- cash-count.sql; they are not repeated here.

-- ---------------------------------------------------------------------------
-- private helpers (used by RLS policies)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.is_admin()
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  select exists (
    select 1 from public."user"
    where uuid = (select auth.uid()) and is_active = true and role = 'admin'
  )
$function$;

CREATE OR REPLACE FUNCTION private.is_seller()
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  select exists (
    select 1 from public."user"
    where uuid = (select auth.uid()) and is_active = true and role = 'seller'
  )
$function$;

CREATE OR REPLACE FUNCTION private.user_store_ids()
 RETURNS SETOF bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  select us.store_id
  from public.user_store us
  join public."user" u on u.uuid = us.user_id
  where us.user_id = (select auth.uid()) and u.is_active = true
$function$;

CREATE OR REPLACE FUNCTION private.is_store_member(sid bigint)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  select private.is_seller() and sid in (select private.user_store_ids())
$function$;

CREATE OR REPLACE FUNCTION private.can_access_store(sid bigint)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  select private.is_admin() or private.is_store_member(sid)
$function$;

-- ---------------------------------------------------------------------------
-- create_sale (checks stock, locks products, logs stock + cash)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_sale(p_store_id bigint, p_customer_id bigint, p_amount_paid numeric, p_payment_mode payment_mode, p_items jsonb)
 RETURNS bigint LANGUAGE plpgsql SET search_path TO ''
AS $function$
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

  -- Stock check: lock each product (in id order, so two sales can't deadlock)
  -- and make sure there is enough for the TOTAL asked across all cart lines.
  for v_item in
    select (e->>'product_id')::bigint as product_id,
           sum((e->>'quantity')::numeric) as quantity
    from jsonb_array_elements(p_items) e
    group by 1
    order by 1
  loop
    select name, stock_qty into v_product
    from public.product
    where id = v_item.product_id and store_id = p_store_id and is_active = true
    for update;

    if not found then
      raise exception 'Product not found in store';
    end if;

    if v_item.quantity > v_product.stock_qty then
      raise exception 'Not enough stock for "%" (available %, requested %)',
        v_product.name, v_product.stock_qty, v_item.quantity::int;
    end if;
  end loop;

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
$function$;

-- ---------------------------------------------------------------------------
-- delete_sale: restores stock, voids the cash this sale put in the drawer.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.delete_sale(p_store_id bigint, p_transaction_id bigint)
 RETURNS bigint LANGUAGE plpgsql SET search_path TO ''
AS $function$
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
$function$;

-- ---------------------------------------------------------------------------
-- create_stock_in (owner cash OUT, updates product cost)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_stock_in(p_store_id bigint, p_date date, p_lines jsonb)
 RETURNS bigint[] LANGUAGE plpgsql SET search_path TO ''
AS $function$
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
$function$;

-- ---------------------------------------------------------------------------
-- create_stock_adjustment
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_stock_adjustment(p_store_id bigint, p_date date, p_reason text, p_lines jsonb)
 RETURNS bigint[] LANGUAGE plpgsql SET search_path TO ''
AS $function$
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
$function$;

-- ---------------------------------------------------------------------------
-- collect_payment / void_payment (customer utang)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.collect_payment(p_store_id bigint, p_customer_id bigint, p_amount numeric)
 RETURNS jsonb LANGUAGE plpgsql SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.void_payment(p_store_id bigint, p_payment_id bigint)
 RETURNS numeric LANGUAGE plpgsql SET search_path TO ''
AS $function$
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
$function$;

-- ---------------------------------------------------------------------------
-- create_expense / delete_expense
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_expense(p_store_id bigint, p_amount numeric, p_note text, p_date date)
 RETURNS bigint LANGUAGE plpgsql SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.delete_expense(p_store_id bigint, p_id bigint)
 RETURNS bigint LANGUAGE plpgsql SET search_path TO ''
AS $function$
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
$function$;

-- ---------------------------------------------------------------------------
-- record_cash_movement / record_cash_count: see record-cash-movement.sql and
-- cash-count.sql (unchanged, kept in their own files).
-- ---------------------------------------------------------------------------
