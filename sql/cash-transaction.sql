-- Reference for the cash_transaction table, matching the live database.
-- Append-only cash ledger. No UPDATE/DELETE policies.
--
-- Access is by store membership (user_store) via private.is_store_member(),
-- defined in multi-store.sql. Run multi-store.sql before this file.
-- Manual Cash In / Cash Out go through record_cash_movement()
-- (record-cash-movement.sql); sales, expenses and stock-in write through the
-- functions in atomic-writes.sql.

do $$ begin
  create type cash_transaction_type as enum (
    'opening_cash',
    'sale',
    'credit_payment',
    'expense',
    'stock_in',
    'transfer_to_vault',
    'transfer_from_vault',
    'vault_deposit',
    'vault_withdrawal'
  );
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type cash_transaction_direction as enum ('IN', 'OUT');
exception
  when duplicate_object then null;
end $$;

create table if not exists cash_transaction (
  ct_id bigint generated always as identity primary key,
  date date not null default (current_date),
  type cash_transaction_type not null,
  direction cash_transaction_direction not null,
  amount numeric not null check (amount > 0),
  store_id bigint not null references store (id),
  note text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references "user" (uuid) on delete set null
);

create index if not exists cash_transaction_store_id_date_idx
  on cash_transaction (store_id, date desc);

alter table cash_transaction enable row level security;

drop policy if exists "Access cash_transaction select" on cash_transaction;
create policy "Access cash_transaction select"
  on cash_transaction for select to authenticated
  using (private.is_store_member(store_id));

drop policy if exists "Access cash_transaction insert" on cash_transaction;
create policy "Access cash_transaction insert"
  on cash_transaction for insert to authenticated
  with check (private.is_store_member(store_id));

-- No UPDATE/DELETE policies: append-only ledger.
