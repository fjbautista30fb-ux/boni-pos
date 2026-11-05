-- End-of-day cash count. The seller counts the physical drawer cash; the app
-- stores what the ledger expected at that moment and the difference.
-- Append-only (no UPDATE/DELETE policies), like cash_transaction.
-- Requires multi-store.sql (private.is_store_member) and cash-transaction.sql.

create table if not exists public.cash_count (
  id bigint generated always as identity primary key,
  store_id bigint not null references public.store (id),
  date date not null default (current_date),
  expected numeric not null,
  counted numeric not null check (counted >= 0),
  difference numeric not null,
  note text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public."user" (uuid) on delete set null
);

create index if not exists cash_count_store_id_created_at_idx
  on public.cash_count (store_id, created_at desc);

alter table public.cash_count enable row level security;

drop policy if exists "Access cash_count select" on public.cash_count;
create policy "Access cash_count select"
  on public.cash_count for select to authenticated
  using (private.is_store_member(store_id));

drop policy if exists "Access cash_count insert" on public.cash_count;
create policy "Access cash_count insert"
  on public.cash_count for insert to authenticated
  with check (private.is_store_member(store_id));

-- Expected = drawer balance (same rule as lib/cash/compute-cash-balances.ts).
create or replace function public.record_cash_count(
  p_store_id bigint,
  p_counted  numeric,
  p_date     date,
  p_note     text default null
) returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_expected numeric;
  v_id       bigint;
begin
  if not private.is_store_member(p_store_id) then
    raise exception 'You do not have access to this store';
  end if;

  if p_counted is null or p_counted < 0 then
    raise exception 'Counted cash cannot be negative';
  end if;

  if p_date is null then
    raise exception 'Date is required';
  end if;

  -- Same lock as record_cash_movement so the expected figure is consistent.
  perform pg_advisory_xact_lock(hashtextextended('cash_transaction:' || p_store_id, 0));

  select coalesce(sum(
           case
             when type in ('vault_deposit', 'vault_withdrawal') then 0
             when direction = 'IN' then amount
             else -amount
           end), 0)
  into v_expected
  from public.cash_transaction
  where store_id = p_store_id;

  insert into public.cash_count (store_id, date, expected, counted, difference, note)
  values (p_store_id, p_date, v_expected, p_counted, p_counted - v_expected,
          nullif(btrim(p_note), ''))
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.record_cash_count(bigint, numeric, date, text) from public, anon;
grant execute on function public.record_cash_count(bigint, numeric, date, text) to authenticated;

create index if not exists cash_count_created_by_idx
  on public.cash_count (created_by);
