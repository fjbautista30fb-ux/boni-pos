-- Admin is view-only for inventory. NOT yet applied: run in the SQL editor.
--
-- Owners (sellers assigned to the store) are the only ones who can add, edit
-- or remove products and categories, change stock, or upload product photos.
-- Admin keeps READ access to browse a store's inventory.

-- Products
alter policy "Insert products" on public.product
  with check (private.is_store_member(store_id));
alter policy "Update products" on public.product
  using (private.is_store_member(store_id))
  with check (private.is_store_member(store_id));
alter policy "Delete products" on public.product
  using (private.is_store_member(store_id));

-- Categories
alter policy "Access category insert" on public.category
  with check (private.is_store_member(store_id));
alter policy "Access category update" on public.category
  using (private.is_store_member(store_id))
  with check (private.is_store_member(store_id));
alter policy "Access category delete" on public.category
  using (private.is_store_member(store_id));

-- Stock changes and their history
alter policy "Access stock_adjustment insert" on public.stock_adjustment
  with check (private.is_store_member(store_id));
alter policy "Access stock_movement insert" on public.stock_movement
  with check (private.is_store_member(store_id));

-- Product photos (storage): owners of that store's folder only
alter policy "Store members upload product images" on storage.objects
  with check (
    bucket_id = 'product-images'
    and private.is_seller()
    and (storage.foldername(name))[1] in (select s::text from private.user_store_ids() s)
  );
alter policy "Store members update product images" on storage.objects
  using (
    bucket_id = 'product-images'
    and private.is_seller()
    and (storage.foldername(name))[1] in (select s::text from private.user_store_ids() s)
  )
  with check (
    bucket_id = 'product-images'
    and private.is_seller()
    and (storage.foldername(name))[1] in (select s::text from private.user_store_ids() s)
  );
alter policy "Store members delete product images" on storage.objects
  using (
    bucket_id = 'product-images'
    and private.is_seller()
    and (storage.foldername(name))[1] in (select s::text from private.user_store_ids() s)
  );

-- create_stock_adjustment: owners only (same body as sql/atomic-writes.sql).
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
