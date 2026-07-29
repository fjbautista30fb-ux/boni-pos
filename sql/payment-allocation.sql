-- LIST A: run this in Supabase if customer + payments already exist.
-- Safe with existing data. Does not wipe rows.
-- Adds payment_allocation + DELETE policies needed for Payment history → Delete.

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

-- Allow deleting payments (for Delete on payment history)
drop policy if exists "Admin delete payments" on payments;
create policy "Admin delete payments" on payments for delete to authenticated
  using (exists (select 1 from "user" u where u.uuid = auth.uid() and u.is_active = true and u.role = 'admin'));

drop policy if exists "Seller delete payments" on payments;
create policy "Seller delete payments" on payments for delete to authenticated
  using (exists (select 1 from "user" u where u.uuid = auth.uid() and u.is_active = true and u.role = 'seller' and u.store_id = payments.store_id));
