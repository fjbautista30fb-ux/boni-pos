-- Reference for expense table (apply in Supabase if not already applied).

create table if not exists expense (
  id bigint generated always as identity primary key,
  store_id bigint not null references store (id),
  amount numeric(12, 2) not null check (amount > 0),
  note text,
  expense_date date not null default (current_date),
  created_at timestamptz not null default now()
);

create index if not exists expense_store_id_expense_date_idx
  on expense (store_id, expense_date desc);

alter table expense enable row level security;

-- SELECT
drop policy if exists "Admin select expense" on expense;
create policy "Admin select expense"
  on expense for select to authenticated
  using (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'admin'
    )
  );

drop policy if exists "Seller select expense" on expense;
create policy "Seller select expense"
  on expense for select to authenticated
  using (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'seller'
        and u.store_id = expense.store_id
    )
  );

-- INSERT
drop policy if exists "Admin insert expense" on expense;
create policy "Admin insert expense"
  on expense for insert to authenticated
  with check (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'admin'
    )
  );

drop policy if exists "Seller insert expense" on expense;
create policy "Seller insert expense"
  on expense for insert to authenticated
  with check (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'seller'
        and u.store_id = expense.store_id
    )
  );

-- DELETE
drop policy if exists "Admin delete expense" on expense;
create policy "Admin delete expense"
  on expense for delete to authenticated
  using (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'admin'
    )
  );

drop policy if exists "Seller delete expense" on expense;
create policy "Seller delete expense"
  on expense for delete to authenticated
  using (
    exists (
      select 1 from "user" u
      where u.uuid = auth.uid()
        and u.is_active = true
        and u.role = 'seller'
        and u.store_id = expense.store_id
    )
  );
