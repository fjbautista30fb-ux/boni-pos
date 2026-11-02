-- Security hardening (step 1). NOT yet applied to Supabase: run it in the SQL
-- editor or approve it via the Supabase MCP apply_migration tool.

-- 1. anon: only what the public catalog (/s/[storeId]) needs. No cost, no sku, no writes.
revoke all on all tables in schema public from anon;
grant select on public.store to anon;
grant select (id, store_id, name, description, price, stock_qty, threshold, category_id, is_active, image_url)
  on public.product to anon;

-- 2. RLS helper functions: authenticated only (no longer callable via /rest/v1/rpc by anon).
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_seller() from public, anon;
revoke execute on function public.current_user_role() from public, anon;
revoke execute on function public.current_user_store_id() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_seller() to authenticated;
grant execute on function public.current_user_role() to authenticated;
grant execute on function public.current_user_store_id() to authenticated;

-- 3. Storage: uploads/updates/deletes limited to the user's own store folder
--    (path is `${storeId}/${uuid}.ext`, see lib/products/upload-product-image.ts). Admin: any.
drop policy if exists "Authenticated upload product images" on storage.objects;
drop policy if exists "Authenticated update product images" on storage.objects;
drop policy if exists "Authenticated delete product images" on storage.objects;

create policy "Store members upload product images" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'product-images'
    and (public.is_admin() or (storage.foldername(name))[1] = public.current_user_store_id()::text)
  );

create policy "Store members update product images" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'product-images'
    and (public.is_admin() or (storage.foldername(name))[1] = public.current_user_store_id()::text)
  )
  with check (
    bucket_id = 'product-images'
    and (public.is_admin() or (storage.foldername(name))[1] = public.current_user_store_id()::text)
  );

create policy "Store members delete product images" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'product-images'
    and (public.is_admin() or (storage.foldername(name))[1] = public.current_user_store_id()::text)
  );
