-- Run in Supabase SQL editor ONLY if the public catalog at /s/[storeId]
-- fails to load products/store for anonymous visitors (RLS blocking SELECT).
--
-- Do NOT enable RLS here if your app already works without it.
-- Enabling RLS without seller/admin policies will break authenticated access.
--
-- These policies are SELECT-only for anon + authenticated.
-- The app never sends cost/sku to the public catalog UI.

drop policy if exists "Public read active stores" on store;
create policy "Public read active stores"
  on store
  for select
  to anon, authenticated
  using (is_active = true);

drop policy if exists "Public read products" on product;
create policy "Public read products"
  on product
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from store
      where store.id = product.store_id
        and store.is_active = true
    )
  );
