-- Category (store-scoped). Paste in Supabase SQL editor.

create table if not exists category (
  id bigint generated always as identity primary key,
  store_id bigint not null references store (id),
  name text not null,
  description text,
  icon text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint category_store_name_unique unique (store_id, name)
);

create index if not exists category_store_id_sort_idx
  on category (store_id, sort_order, name);

alter table category enable row level security;

-- SELECT
drop policy if exists "Admin select category" on category;
create policy "Admin select category"
  on category for select to authenticated
  using (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'admin'
    )
  );

drop policy if exists "Seller select category" on category;
create policy "Seller select category"
  on category for select to authenticated
  using (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'seller'
        and u.store_id = category.store_id
    )
  );

-- INSERT
drop policy if exists "Admin insert category" on category;
create policy "Admin insert category"
  on category for insert to authenticated
  with check (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'admin'
    )
  );

drop policy if exists "Seller insert category" on category;
create policy "Seller insert category"
  on category for insert to authenticated
  with check (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'seller'
        and u.store_id = category.store_id
    )
  );

-- UPDATE
drop policy if exists "Admin update category" on category;
create policy "Admin update category"
  on category for update to authenticated
  using (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'admin'
    )
  );

drop policy if exists "Seller update category" on category;
create policy "Seller update category"
  on category for update to authenticated
  using (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'seller'
        and u.store_id = category.store_id
    )
  )
  with check (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'seller'
        and u.store_id = category.store_id
    )
  );

-- DELETE
drop policy if exists "Admin delete category" on category;
create policy "Admin delete category"
  on category for delete to authenticated
  using (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'admin'
    )
  );

drop policy if exists "Seller delete category" on category;
create policy "Seller delete category"
  on category for delete to authenticated
  using (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'seller'
        and u.store_id = category.store_id
    )
  );
