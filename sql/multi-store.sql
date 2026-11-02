-- Step 2: multi-store users + per-owner attribution.
-- NOT yet applied. Run in the Supabase SQL editor (single run, one transaction).
--
-- What it does
--   1. user_store junction table (a user can belong to many stores), backfilled
--      from the legacy user.store_id column (column is KEPT for now so the
--      current app code keeps working; drop it in a later migration).
--   2. New RLS helpers in a non-exposed `private` schema (clears the
--      "SECURITY DEFINER callable via /rest/v1/rpc" advisor warnings).
--   3. Rewrites every RLS policy: one policy per action (no duplicate
--      permissive policies), uses the helpers. Admin gets read access to
--      transaction / transaction_item (monitoring), plus user / user_store.
--   4. created_by (defaults to auth.uid(), so NO app code change is needed to
--      stamp it) on the tables that record entries, for per-owner reporting.
--   5. Rewrites the storage policies and drops the old public.* helpers.
--   6. Adds the two missing foreign-key indexes.

-- ---------------------------------------------------------------------------
-- 1. user_store
-- ---------------------------------------------------------------------------
create table if not exists public.user_store (
  user_id  uuid   not null references public."user"(uuid) on delete cascade,
  store_id bigint not null references public.store(id)    on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, store_id)
);
create index if not exists user_store_store_id_idx on public.user_store (store_id);

insert into public.user_store (user_id, store_id)
select uuid, store_id from public."user" where store_id is not null
on conflict do nothing;

alter table public.user_store enable row level security;

-- ---------------------------------------------------------------------------
-- 2. private helpers
-- ---------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public."user"
    where uuid = (select auth.uid()) and is_active = true and role = 'admin'
  )
$$;

create or replace function private.is_seller()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public."user"
    where uuid = (select auth.uid()) and is_active = true and role = 'seller'
  )
$$;

-- Stores the signed-in (active) user belongs to.
create or replace function private.user_store_ids()
returns setof bigint language sql stable security definer set search_path = ''
as $$
  select us.store_id
  from public.user_store us
  join public."user" u on u.uuid = us.user_id
  where us.user_id = (select auth.uid()) and u.is_active = true
$$;

-- Active seller who belongs to the given store.
create or replace function private.is_store_member(sid bigint)
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.is_seller() and sid in (select private.user_store_ids())
$$;

-- Admin (any store) or seller member of the store. Use for reads and most writes.
create or replace function private.can_access_store(sid bigint)
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.is_admin() or private.is_store_member(sid)
$$;

revoke execute on all functions in schema private from public, anon;
grant  execute on all functions in schema private to authenticated;

-- ---------------------------------------------------------------------------
-- 3. policies: drop everything on the app tables, then recreate
-- ---------------------------------------------------------------------------
do $$
declare p record;
begin
  for p in
    select schemaname, tablename, policyname from pg_policies
    where schemaname = 'public'
      and tablename in ('store','user','user_store','product','category','customer',
        'transaction','transaction_item','payments','expense','stock_in',
        'stock_adjustment','stock_movement','cash_transaction')
  loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

-- store
create policy "Public read active stores" on public.store
  for select to anon, authenticated using (is_active = true);
create policy "Members read own stores" on public.store
  for select to authenticated using (private.can_access_store(id));
create policy "Admin insert stores" on public.store
  for insert to authenticated with check (private.is_admin());
create policy "Admin update stores" on public.store
  for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy "Admin delete stores" on public.store
  for delete to authenticated using (private.is_admin());

-- user / user_store (admin creates users via the service role, bypassing RLS)
create policy "Read own or admin read users" on public."user"
  for select to authenticated
  using (uuid = (select auth.uid()) or private.is_admin());
create policy "Admin update users" on public."user"
  for update to authenticated using (private.is_admin()) with check (private.is_admin());

create policy "Read own or admin read memberships" on public.user_store
  for select to authenticated
  using (user_id = (select auth.uid()) or private.is_admin());
create policy "Admin insert memberships" on public.user_store
  for insert to authenticated with check (private.is_admin());
create policy "Admin delete memberships" on public.user_store
  for delete to authenticated using (private.is_admin());

-- product: public catalog read + admin/member full access
create policy "Public read products of active stores" on public.product
  for select to anon
  using (exists (select 1 from public.store s where s.id = product.store_id and s.is_active = true));
create policy "Read products" on public.product
  for select to authenticated
  using (
    private.can_access_store(store_id)
    or exists (select 1 from public.store s where s.id = product.store_id and s.is_active = true)
  );
create policy "Insert products" on public.product
  for insert to authenticated with check (private.can_access_store(store_id));
create policy "Update products" on public.product
  for update to authenticated
  using (private.can_access_store(store_id)) with check (private.can_access_store(store_id));
create policy "Delete products" on public.product
  for delete to authenticated using (private.can_access_store(store_id));

-- tables with select / insert / update / delete for admin + store members
do $$
declare t text; c text;
begin
  for t, c in
    select * from (values
      ('category','select'),('category','insert'),('category','update'),('category','delete'),
      ('customer','select'),('customer','insert'),('customer','update'),
      ('expense','select'),('expense','insert'),('expense','delete'),
      ('payments','select'),('payments','insert'),
      ('stock_in','select'),('stock_in','insert'),
      ('stock_adjustment','select'),('stock_adjustment','insert'),
      ('stock_movement','select'),('stock_movement','insert'),
      ('cash_transaction','select'),('cash_transaction','insert')
    ) v(tbl, cmd)
  loop
    if c = 'select' then
      execute format('create policy %I on public.%I for select to authenticated using (private.can_access_store(store_id))',
        'Access '||t||' select', t);
    elsif c = 'insert' then
      execute format('create policy %I on public.%I for insert to authenticated with check (private.can_access_store(store_id))',
        'Access '||t||' insert', t);
    elsif c = 'update' then
      execute format('create policy %I on public.%I for update to authenticated using (private.can_access_store(store_id)) with check (private.can_access_store(store_id))',
        'Access '||t||' update', t);
    else
      execute format('create policy %I on public.%I for delete to authenticated using (private.can_access_store(store_id))',
        'Access '||t||' delete', t);
    end if;
  end loop;
end $$;

-- transaction / transaction_item: admin read-only, sellers read+write own stores
create policy "Read transactions" on public.transaction
  for select to authenticated using (private.can_access_store(store_id));
create policy "Seller insert transactions" on public.transaction
  for insert to authenticated with check (private.is_store_member(store_id));
create policy "Seller update transactions" on public.transaction
  for update to authenticated
  using (private.is_store_member(store_id)) with check (private.is_store_member(store_id));
create policy "Seller delete transactions" on public.transaction
  for delete to authenticated using (private.is_store_member(store_id));

create policy "Read transaction items" on public.transaction_item
  for select to authenticated
  using (exists (select 1 from public.transaction t
                 where t.id = transaction_item.transaction_id
                   and private.can_access_store(t.store_id)));
create policy "Seller insert transaction items" on public.transaction_item
  for insert to authenticated
  with check (exists (select 1 from public.transaction t
                      where t.id = transaction_item.transaction_id
                        and private.is_store_member(t.store_id)));
create policy "Seller update transaction items" on public.transaction_item
  for update to authenticated
  using (exists (select 1 from public.transaction t
                 where t.id = transaction_item.transaction_id
                   and private.is_store_member(t.store_id)))
  with check (exists (select 1 from public.transaction t
                      where t.id = transaction_item.transaction_id
                        and private.is_store_member(t.store_id)));
create policy "Seller delete transaction items" on public.transaction_item
  for delete to authenticated
  using (exists (select 1 from public.transaction t
                 where t.id = transaction_item.transaction_id
                   and private.is_store_member(t.store_id)));

-- ---------------------------------------------------------------------------
-- 4. created_by (stamped automatically from the JWT; old rows stay NULL)
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['transaction','payments','expense','stock_in',
    'stock_adjustment','stock_movement','cash_transaction','customer']
  loop
    execute format('alter table public.%I add column if not exists created_by uuid default auth.uid() references public."user"(uuid) on delete set null', t);
    execute format('create index if not exists %I on public.%I (created_by)', t||'_created_by_idx', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 5. storage + remove old helpers
-- ---------------------------------------------------------------------------
drop policy if exists "Store members upload product images" on storage.objects;
drop policy if exists "Store members update product images" on storage.objects;
drop policy if exists "Store members delete product images" on storage.objects;

create policy "Store members upload product images" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'product-images'
    and (private.is_admin()
         or (private.is_seller()
             and (storage.foldername(name))[1] in (select s::text from private.user_store_ids() s)))
  );
create policy "Store members update product images" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'product-images'
    and (private.is_admin()
         or (private.is_seller()
             and (storage.foldername(name))[1] in (select s::text from private.user_store_ids() s)))
  )
  with check (
    bucket_id = 'product-images'
    and (private.is_admin()
         or (private.is_seller()
             and (storage.foldername(name))[1] in (select s::text from private.user_store_ids() s)))
  );
create policy "Store members delete product images" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'product-images'
    and (private.is_admin()
         or (private.is_seller()
             and (storage.foldername(name))[1] in (select s::text from private.user_store_ids() s)))
  );

drop function if exists public.is_admin();
drop function if exists public.is_seller();
drop function if exists public.current_user_role();
drop function if exists public.current_user_store_id();

-- ---------------------------------------------------------------------------
-- 6. missing FK indexes
-- ---------------------------------------------------------------------------
create index if not exists product_category_id_idx on public.product (category_id);
create index if not exists transaction_item_product_id_idx on public.transaction_item (product_id);
