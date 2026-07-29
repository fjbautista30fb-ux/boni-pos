-- Run in Supabase SQL editor before using /admin/products
create table if not exists product (
  id bigint generated always as identity primary key,
  sku text,
  name text not null,
  description text,
  cost numeric(12, 2) not null default 0,
  price numeric(12, 2) not null default 0,
  stock_qty integer not null default 0,
  threshold integer,
  store_id bigint not null references store (id)
);

-- If product already exists, run these instead:
-- alter table product alter column sku drop not null;
-- alter table product add column if not exists threshold integer;
-- alter table product add column if not exists is_active boolean not null default true;
