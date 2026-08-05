-- Stock In: restock cost/money records. Paste in Supabase SQL editor if not applied via MCP.
-- product.stock_qty and stock_movement remain the on-hand qty ledger.

create table if not exists stock_in (
  id bigint generated always as identity primary key,
  store_id bigint not null references store (id),
  product_id bigint not null references product (id),
  qty integer not null check (qty > 0),
  unit_cost numeric(12, 2) not null check (unit_cost >= 0),
  total numeric(12, 2) generated always as (qty * unit_cost) stored,
  stock_in_date date not null default (current_date),
  created_at timestamptz not null default now()
);

create index if not exists stock_in_store_id_stock_in_date_idx
  on stock_in (store_id, stock_in_date desc);

create index if not exists stock_in_product_id_stock_in_date_idx
  on stock_in (product_id, stock_in_date desc);

alter table stock_in enable row level security;

-- SELECT
drop policy if exists "Admin select stock_in" on stock_in;
create policy "Admin select stock_in"
  on stock_in for select to authenticated
  using (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'admin'
    )
  );

drop policy if exists "Seller select stock_in" on stock_in;
create policy "Seller select stock_in"
  on stock_in for select to authenticated
  using (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'seller'
        and u.store_id = stock_in.store_id
    )
  );

-- INSERT
drop policy if exists "Admin insert stock_in" on stock_in;
create policy "Admin insert stock_in"
  on stock_in for insert to authenticated
  with check (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'admin'
    )
  );

drop policy if exists "Seller insert stock_in" on stock_in;
create policy "Seller insert stock_in"
  on stock_in for insert to authenticated
  with check (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'seller'
        and u.store_id = stock_in.store_id
    )
  );

-- No UPDATE/DELETE policies: append-only for now.
