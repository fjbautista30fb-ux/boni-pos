-- Reference for cash_transaction table (apply in Supabase if not already applied).
-- Append-only cash ledger. No UPDATE/DELETE policies.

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
  amount numeric(12, 2) not null check (amount > 0),
  store_id bigint not null references store (id),
  note text,
  created_at timestamptz not null default now()
);

create index if not exists cash_transaction_store_id_date_idx
  on cash_transaction (store_id, date desc);

alter table cash_transaction enable row level security;

-- SELECT
drop policy if exists "Admin select cash_transaction" on cash_transaction;
create policy "Admin select cash_transaction"
  on cash_transaction for select to authenticated
  using (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'admin'
    )
  );

drop policy if exists "Seller select cash_transaction" on cash_transaction;
create policy "Seller select cash_transaction"
  on cash_transaction for select to authenticated
  using (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'seller'
        and u.store_id = cash_transaction.store_id
    )
  );

-- INSERT
drop policy if exists "Admin insert cash_transaction" on cash_transaction;
create policy "Admin insert cash_transaction"
  on cash_transaction for insert to authenticated
  with check (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'admin'
    )
  );

drop policy if exists "Seller insert cash_transaction" on cash_transaction;
create policy "Seller insert cash_transaction"
  on cash_transaction for insert to authenticated
  with check (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'seller'
        and u.store_id = cash_transaction.store_id
    )
  );

-- No UPDATE/DELETE policies: append-only ledger.
