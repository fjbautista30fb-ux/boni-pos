-- Cash shifts: open the drawer with a count, close it with a count.
-- One open shift per store at a time. Opening and closing each compare the
-- counted cash with what the ledger expects (same drawer rule as
-- record_cash_count: everything except vault_deposit / vault_withdrawal).
-- Requires multi-store.sql (private.is_store_member) and cash-transaction.sql.

create table if not exists public.cash_shift (
  id bigint generated always as identity primary key,
  store_id bigint not null references public.store (id),
  opened_at timestamptz not null default now(),
  opened_by uuid default auth.uid() references public."user" (uuid) on delete set null,
  opened_by_name text,
  opening_counted numeric not null check (opening_counted >= 0),
  opening_expected numeric not null,
  opening_note text,
  closed_at timestamptz,
  closed_by uuid references public."user" (uuid) on delete set null,
  closed_by_name text,
  closing_counted numeric check (closing_counted >= 0),
  closing_expected numeric,
  closing_note text
);

-- Only one open shift per store.
create unique index if not exists cash_shift_one_open_per_store
  on public.cash_shift (store_id) where closed_at is null;
create index if not exists cash_shift_store_opened_idx on public.cash_shift (store_id, opened_at desc);
create index if not exists cash_shift_opened_by_idx on public.cash_shift (opened_by);
create index if not exists cash_shift_closed_by_idx on public.cash_shift (closed_by);

alter table public.cash_shift enable row level security;

drop policy if exists "Access cash_shift select" on public.cash_shift;
create policy "Access cash_shift select" on public.cash_shift
  for select to authenticated using (private.is_store_member(store_id));

drop policy if exists "Access cash_shift insert" on public.cash_shift;
create policy "Access cash_shift insert" on public.cash_shift
  for insert to authenticated with check (private.is_store_member(store_id));

-- A shift can only be changed while it is open (that is how it gets closed).
drop policy if exists "Access cash_shift close" on public.cash_shift;
create policy "Access cash_shift close" on public.cash_shift
  for update to authenticated
  using (private.is_store_member(store_id) and closed_at is null)
  with check (private.is_store_member(store_id));

-- Expected drawer cash from the ledger for a store.
create or replace function private.drawer_expected(p_store_id bigint)
returns numeric
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(
    case
      when type in ('vault_deposit', 'vault_withdrawal') then 0
      when direction = 'IN' then amount
      else -amount
    end), 0)
  from public.cash_transaction
  where store_id = p_store_id
$$;

create or replace function public.open_cash_shift(
  p_store_id bigint,
  p_counted  numeric,
  p_note     text default null
) returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_id   bigint;
  v_name text;
begin
  if not private.is_store_member(p_store_id) then
    raise exception 'You do not have access to this store';
  end if;

  if p_counted is null or p_counted < 0 then
    raise exception 'Counted cash cannot be negative';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('cash_transaction:' || p_store_id, 0));

  if exists (select 1 from public.cash_shift where store_id = p_store_id and closed_at is null) then
    raise exception 'A shift is already open. Close it first.';
  end if;

  select name into v_name from public."user" where uuid = (select auth.uid());

  insert into public.cash_shift
    (store_id, opened_by_name, opening_counted, opening_expected, opening_note)
  values
    (p_store_id, v_name, p_counted, private.drawer_expected(p_store_id), nullif(btrim(p_note), ''))
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.close_cash_shift(
  p_store_id bigint,
  p_counted  numeric,
  p_note     text default null
) returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_id   bigint;
  v_name text;
begin
  if not private.is_store_member(p_store_id) then
    raise exception 'You do not have access to this store';
  end if;

  if p_counted is null or p_counted < 0 then
    raise exception 'Counted cash cannot be negative';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('cash_transaction:' || p_store_id, 0));

  select id into v_id
  from public.cash_shift
  where store_id = p_store_id and closed_at is null
  for update;

  if not found then
    raise exception 'There is no open shift to close';
  end if;

  select name into v_name from public."user" where uuid = (select auth.uid());

  update public.cash_shift
  set closed_at = now(),
      closed_by = (select auth.uid()),
      closed_by_name = v_name,
      closing_counted = p_counted,
      closing_expected = private.drawer_expected(p_store_id),
      closing_note = nullif(btrim(p_note), '')
  where id = v_id;

  return v_id;
end;
$$;

revoke all on function public.open_cash_shift(bigint, numeric, text) from public, anon;
revoke all on function public.close_cash_shift(bigint, numeric, text) from public, anon;
grant execute on function public.open_cash_shift(bigint, numeric, text) to authenticated;
grant execute on function public.close_cash_shift(bigint, numeric, text) to authenticated;
