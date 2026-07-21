-- Reference for utang tables (apply in Supabase if not already applied).
-- customer, payments, and transaction.customer_id.

-- create table if not exists customer (
--   id bigint generated always as identity primary key,
--   store_id bigint not null references store (id),
--   name text not null,
--   phone text,
--   note text,
--   created_at timestamptz not null default now()
-- );

-- alter table transaction
--   add column if not exists customer_id bigint references customer (id);

-- create table if not exists payments (
--   id bigint generated always as identity primary key,
--   customer_id bigint not null references customer (id),
--   store_id bigint not null references store (id),
--   amount numeric(12, 2) not null check (amount > 0),
--   created_at timestamptz not null default now()
-- );
