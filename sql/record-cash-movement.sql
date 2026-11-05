-- Atomic manual cash movements (Cash In / Cash Out / vault deposit / withdrawal).
--
-- Replaces the old "read the ledger in app code, then insert" flow, which could
-- let two simultaneous requests overdraw the vault, and never checked the drawer.
--
-- Runs as the signed-in user (SECURITY INVOKER), so RLS still applies. A
-- per-store advisory lock serializes manual movements for the same store; sales
-- and other automatic entries only ADD cash (or are written by their own
-- functions), so they do not need the lock.
--
-- Balance rules mirror lib/cash/compute-cash-balances.ts:
--   drawer = signed sum of every row except vault_deposit / vault_withdrawal
--   vault  = transfer_to_vault + vault_deposit - transfer_from_vault - vault_withdrawal

create or replace function public.record_cash_movement(
  p_store_id  bigint,
  p_type      public.cash_transaction_type,
  p_direction public.cash_transaction_direction,
  p_amount    numeric,
  p_date      date,
  p_note      text default null
) returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_drawer numeric;
  v_vault  numeric;
  v_id     bigint;
begin
  if not private.is_store_member(p_store_id) then
    raise exception 'You do not have access to this store';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Amount must be greater than 0';
  end if;

  if p_date is null then
    raise exception 'Date is required';
  end if;

  -- Only the manual movement types; sales, expenses etc. have their own functions.
  if not (
       p_type = 'opening_cash'
    or (p_type = 'transfer_to_vault'   and p_direction = 'OUT')
    or (p_type = 'transfer_from_vault' and p_direction = 'IN')
    or (p_type = 'vault_deposit'       and p_direction = 'IN')
    or (p_type = 'vault_withdrawal'    and p_direction = 'OUT')
  ) then
    raise exception 'Invalid cash movement type';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('cash_transaction:' || p_store_id, 0));

  select
    coalesce(sum(
      case
        when type in ('vault_deposit', 'vault_withdrawal') then 0
        when direction = 'IN' then amount
        else -amount
      end), 0),
    coalesce(sum(
      case type
        when 'transfer_to_vault'   then amount
        when 'vault_deposit'       then amount
        when 'transfer_from_vault' then -amount
        when 'vault_withdrawal'    then -amount
        else 0
      end), 0)
  into v_drawer, v_vault
  from public.cash_transaction
  where store_id = p_store_id;

  if p_type in ('transfer_from_vault', 'vault_withdrawal') and p_amount > v_vault then
    raise exception 'Amount exceeds vault balance (%).', to_char(v_vault, 'FM999999990.00');
  end if;

  if p_direction = 'OUT' and p_type in ('opening_cash', 'transfer_to_vault')
     and p_amount > v_drawer then
    raise exception 'Amount exceeds drawer balance (%).', to_char(v_drawer, 'FM999999990.00');
  end if;

  insert into public.cash_transaction (store_id, type, direction, amount, date, note)
  values (p_store_id, p_type, p_direction, p_amount, p_date, nullif(btrim(p_note), ''))
  returning ct_id into v_id;

  return v_id;
end;
$$;

revoke all on function public.record_cash_movement(bigint, public.cash_transaction_type, public.cash_transaction_direction, numeric, date, text) from public, anon;
grant execute on function public.record_cash_movement(bigint, public.cash_transaction_type, public.cash_transaction_direction, numeric, date, text) to authenticated;
