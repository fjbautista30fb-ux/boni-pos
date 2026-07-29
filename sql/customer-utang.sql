-- Utang tables + payment undo support (run in Supabase SQL editor).

-- customer
create table if not exists customer (
  id bigint generated always as identity primary key,
  store_id bigint not null references store (id),
  name text not null,
  phone text,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists customer_store_idx on customer (store_id);

alter table transaction
  add column if not exists customer_id bigint references customer (id);

create index if not exists transaction_customer_idx on transaction (customer_id);

-- payments (repayment ledger)
create table if not exists payments (
  id bigint generated always as identity primary key,
  customer_id bigint not null references customer (id),
  store_id bigint not null references store (id),
  amount numeric(12, 2) not null check (amount > 0),
  created_at timestamptz not null default now()
);

create index if not exists payments_customer_idx
  on payments (customer_id, created_at desc);

create index if not exists payments_store_idx
  on payments (store_id, created_at desc);

-- which sales each payment settled (required for safe undo)
create table if not exists payment_allocation (
  id bigint generated always as identity primary key,
  payment_id bigint not null references payments (id) on delete cascade,
  transaction_id bigint not null references transaction (id),
  store_id bigint not null references store (id),
  amount numeric(12, 2) not null check (amount > 0),
  created_at timestamptz not null default now()
);

create index if not exists payment_allocation_payment_idx
  on payment_allocation (payment_id);

create index if not exists payment_allocation_transaction_idx
  on payment_allocation (transaction_id);

-- RLS: customer
alter table customer enable row level security;

drop policy if exists "Admin select customer" on customer;
create policy "Admin select customer" on customer for select to authenticated
  using (exists (select 1 from "user" u where u.uuid = auth.uid() and u.is_active = true and u.role = 'admin'));

drop policy if exists "Seller select customer" on customer;
create policy "Seller select customer" on customer for select to authenticated
  using (exists (select 1 from "user" u where u.uuid = auth.uid() and u.is_active = true and u.role = 'seller' and u.store_id = customer.store_id));

drop policy if exists "Admin insert customer" on customer;
create policy "Admin insert customer" on customer for insert to authenticated
  with check (exists (select 1 from "user" u where u.uuid = auth.uid() and u.is_active = true and u.role = 'admin'));

drop policy if exists "Seller insert customer" on customer;
create policy "Seller insert customer" on customer for insert to authenticated
  with check (exists (select 1 from "user" u where u.uuid = auth.uid() and u.is_active = true and u.role = 'seller' and u.store_id = customer.store_id));

drop policy if exists "Admin update customer" on customer;
create policy "Admin update customer" on customer for update to authenticated
  using (exists (select 1 from "user" u where u.uuid = auth.uid() and u.is_active = true and u.role = 'admin'));

drop policy if exists "Seller update customer" on customer;
create policy "Seller update customer" on customer for update to authenticated
  using (exists (select 1 from "user" u where u.uuid = auth.uid() and u.is_active = true and u.role = 'seller' and u.store_id = customer.store_id));

-- RLS: payments
alter table payments enable row level security;

drop policy if exists "Admin select payments" on payments;
create policy "Admin select payments" on payments for select to authenticated
  using (exists (select 1 from "user" u where u.uuid = auth.uid() and u.is_active = true and u.role = 'admin'));

drop policy if exists "Seller select payments" on payments;
create policy "Seller select payments" on payments for select to authenticated
  using (exists (select 1 from "user" u where u.uuid = auth.uid() and u.is_active = true and u.role = 'seller' and u.store_id = payments.store_id));

drop policy if exists "Admin insert payments" on payments;
create policy "Admin insert payments" on payments for insert to authenticated
  with check (exists (select 1 from "user" u where u.uuid = auth.uid() and u.is_active = true and u.role = 'admin'));

drop policy if exists "Seller insert payments" on payments;
create policy "Seller insert payments" on payments for insert to authenticated
  with check (exists (select 1 from "user" u where u.uuid = auth.uid() and u.is_active = true and u.role = 'seller' and u.store_id = payments.store_id));

drop policy if exists "Admin delete payments" on payments;
create policy "Admin delete payments" on payments for delete to authenticated
  using (exists (select 1 from "user" u where u.uuid = auth.uid() and u.is_active = true and u.role = 'admin'));

drop policy if exists "Seller delete payments" on payments;
create policy "Seller delete payments" on payments for delete to authenticated
  using (exists (select 1 from "user" u where u.uuid = auth.uid() and u.is_active = true and u.role = 'seller' and u.store_id = payments.store_id));

-- RLS: payment_allocation
alter table payment_allocation enable row level security;

drop policy if exists "Admin select payment_allocation" on payment_allocation;
create policy "Admin select payment_allocation" on payment_allocation for select to authenticated
  using (exists (select 1 from "user" u where u.uuid = auth.uid() and u.is_active = true and u.role = 'admin'));

drop policy if exists "Seller select payment_allocation" on payment_allocation;
create policy "Seller select payment_allocation" on payment_allocation for select to authenticated
  using (exists (select 1 from "user" u where u.uuid = auth.uid() and u.is_active = true and u.role = 'seller' and u.store_id = payment_allocation.store_id));

drop policy if exists "Admin insert payment_allocation" on payment_allocation;
create policy "Admin insert payment_allocation" on payment_allocation for insert to authenticated
  with check (exists (select 1 from "user" u where u.uuid = auth.uid() and u.is_active = true and u.role = 'admin'));

drop policy if exists "Seller insert payment_allocation" on payment_allocation;
create policy "Seller insert payment_allocation" on payment_allocation for insert to authenticated
  with check (exists (select 1 from "user" u where u.uuid = auth.uid() and u.is_active = true and u.role = 'seller' and u.store_id = payment_allocation.store_id));

drop policy if exists "Admin delete payment_allocation" on payment_allocation;
create policy "Admin delete payment_allocation" on payment_allocation for delete to authenticated
  using (exists (select 1 from "user" u where u.uuid = auth.uid() and u.is_active = true and u.role = 'admin'));

drop policy if exists "Seller delete payment_allocation" on payment_allocation;
create policy "Seller delete payment_allocation" on payment_allocation for delete to authenticated
  using (exists (select 1 from "user" u where u.uuid = auth.uid() and u.is_active = true and u.role = 'seller' and u.store_id = payment_allocation.store_id));
