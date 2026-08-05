-- Stock Adjustment: inventory count corrections. Paste in Supabase SQL editor if not applied via MCP.

create table if not exists stock_adjustment (
  id bigint generated always as identity primary key,
  store_id bigint not null references store (id),
  product_id bigint not null references product (id),
  previous_qty integer not null check (previous_qty >= 0),
  actual_qty integer not null check (actual_qty >= 0),
  difference integer generated always as (actual_qty - previous_qty) stored,
  reason text not null,
  stock_adjustment_date date not null default (current_date),
  created_at timestamptz not null default now()
);

create index if not exists stock_adjustment_store_id_date_idx
  on stock_adjustment (store_id, stock_adjustment_date desc);

create index if not exists stock_adjustment_product_id_date_idx
  on stock_adjustment (product_id, stock_adjustment_date desc);

alter table stock_adjustment enable row level security;

-- SELECT
drop policy if exists "Admin select stock_adjustment" on stock_adjustment;
create policy "Admin select stock_adjustment"
  on stock_adjustment for select to authenticated
  using (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'admin'
    )
  );

drop policy if exists "Seller select stock_adjustment" on stock_adjustment;
create policy "Seller select stock_adjustment"
  on stock_adjustment for select to authenticated
  using (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'seller'
        and u.store_id = stock_adjustment.store_id
    )
  );

-- INSERT
drop policy if exists "Admin insert stock_adjustment" on stock_adjustment;
create policy "Admin insert stock_adjustment"
  on stock_adjustment for insert to authenticated
  with check (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'admin'
    )
  );

drop policy if exists "Seller insert stock_adjustment" on stock_adjustment;
create policy "Seller insert stock_adjustment"
  on stock_adjustment for insert to authenticated
  with check (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'seller'
        and u.store_id = stock_adjustment.store_id
    )
  );

-- No UPDATE/DELETE policies: append-only for now.
