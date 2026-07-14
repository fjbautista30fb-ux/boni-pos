-- Reference for POS sales tables (already created in Supabase).
-- Enums and columns must match the live schema.

-- create type payment_mode as enum ('Cash', 'Online', 'Credit');
-- create type payment_status as enum ('Paid', 'Unpaid', 'Partial');

-- create table if not exists transaction (
--   id bigint generated always as identity primary key,
--   store_id bigint references store (id),
--   total_amount numeric(12, 2) not null,
--   total_cost numeric(12, 2) not null default 0,
--   amount_paid numeric(12, 2) not null,
--   payment_mode payment_mode,
--   payment_status payment_status,
--   created_at timestamptz not null default now()
-- );

-- create table if not exists transaction_item (
--   id bigint generated always as identity primary key,
--   transaction_id bigint references transaction (id),
--   product_id bigint references product (id),
--   quantity smallint not null,
--   price numeric(12, 2) not null
-- );

-- Migration: add total_cost (run in Supabase SQL editor if not yet applied)
-- alter table transaction
--   add column if not exists total_cost numeric(12, 2) not null default 0;
--
-- update transaction t
-- set total_cost = coalesce((
--   select sum(ti.quantity * p.cost)
--   from transaction_item ti
--   join product p on p.id = ti.product_id
--   where ti.transaction_id = t.id
-- ), 0);
