-- Run in Supabase SQL editor after category table exists.
-- Links products to categories (nullable — assign manually for now).

alter table product
  add column if not exists category_id bigint references category (id);

create index if not exists product_category_id_idx on product (category_id);
