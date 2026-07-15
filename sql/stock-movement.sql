-- Run in Supabase SQL editor (already applied if you ran this earlier).
-- Ledger for stock changes. product.stock_qty stays the fast on-hand total.

do $$ begin
  create type stock_movement_type as enum (
    'initial',
    'restock',
    'sale',
    'sale_void',
    'adjustment'
  );
exception
  when duplicate_object then null;
end $$;

create table if not exists stock_movement (
  id bigint generated always as identity primary key,
  product_id bigint not null references product (id),
  store_id bigint not null references store (id),
  type stock_movement_type not null,
  quantity integer not null check (quantity <> 0),
  balance_after integer not null,
  reference_type text,
  reference_id bigint,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists stock_movement_product_created_idx
  on stock_movement (product_id, created_at desc);

create index if not exists stock_movement_store_created_idx
  on stock_movement (store_id, created_at desc);

create index if not exists stock_movement_reference_idx
  on stock_movement (reference_type, reference_id);

alter table stock_movement enable row level security;

drop policy if exists "Admin select stock_movement" on stock_movement;
create policy "Admin select stock_movement"
  on stock_movement
  for select
  to authenticated
  using (
    exists (
      select 1
      from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'admin'
    )
  );

drop policy if exists "Seller select stock_movement" on stock_movement;
create policy "Seller select stock_movement"
  on stock_movement
  for select
  to authenticated
  using (
    exists (
      select 1
      from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'seller'
        and u.store_id = stock_movement.store_id
    )
  );

drop policy if exists "Admin insert stock_movement" on stock_movement;
create policy "Admin insert stock_movement"
  on stock_movement
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'admin'
    )
  );

drop policy if exists "Seller insert stock_movement" on stock_movement;
create policy "Seller insert stock_movement"
  on stock_movement
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'seller'
        and u.store_id = stock_movement.store_id
    )
  );

-- No UPDATE/DELETE policies: append-only (use type = 'adjustment' later).
