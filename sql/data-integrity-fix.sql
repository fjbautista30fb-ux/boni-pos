-- Fix for delete_expense and void_payment (found by the rollback test).
-- NOT yet applied: run in the Supabase SQL editor. Safe to run more than once.
--
-- Bug: both functions used SELECT ... FOR UPDATE on tables that deliberately
-- have no UPDATE policy (expense, payments). Row locks need UPDATE access, so
-- the row looked missing ("Expense not found" / "Payment not found").
--
-- Now the DELETE itself claims the row (atomic, race-safe), and void_payment
-- claims the payment's allocations first, so a double click can't undo twice.

create or replace function public.delete_expense(
  p_store_id bigint,
  p_id       bigint
) returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_amount numeric;
  v_today  date := (now() at time zone 'Asia/Manila')::date;
begin
  if not private.is_store_member(p_store_id) then
    raise exception 'You do not have access to this store';
  end if;

  delete from public.expense
  where id = p_id and store_id = p_store_id
  returning amount into v_amount;

  if not found then
    raise exception 'Expense not found';
  end if;

  insert into public.cash_transaction (store_id, type, direction, amount, date, note)
  values (p_store_id, 'expense_void', 'IN', v_amount, v_today,
          'Voided expense #' || p_id);

  return p_id;
end;
$$;

create or replace function public.void_payment(
  p_store_id   bigint,
  p_payment_id bigint
) returns numeric
language plpgsql
set search_path = ''
as $$
declare
  v_alloc  record;
  v_sale   record;
  v_next   numeric;
  v_amount numeric;
  v_any    boolean := false;
  v_today  date := (now() at time zone 'Asia/Manila')::date;
begin
  if not private.is_store_member(p_store_id) then
    raise exception 'You do not have access to this store';
  end if;

  if not exists (
    select 1 from public.payments
    where id = p_payment_id and store_id = p_store_id
  ) then
    raise exception 'Payment not found';
  end if;

  -- Claim the allocations (a second, simultaneous undo finds none and stops).
  for v_alloc in
    with removed as (
      delete from public.payment_allocation
      where payment_id = p_payment_id and store_id = p_store_id
      returning transaction_id, amount
    )
    select transaction_id, sum(amount) as amt
    from removed
    group by transaction_id
    order by transaction_id
  loop
    v_any := true;

    select total_amount, amount_paid into v_sale
    from public.transaction
    where id = v_alloc.transaction_id and store_id = p_store_id
    for update;

    if not found then
      raise exception 'Could not load sale #% to undo the payment', v_alloc.transaction_id;
    end if;

    v_next := greatest(0, v_sale.amount_paid - v_alloc.amt);

    update public.transaction
    set amount_paid = v_next,
        payment_status = case
          when v_sale.total_amount - v_next <= 0 then 'Paid'
          when v_next <= 0 then 'Unpaid'
          else 'Partial'
        end::public.payment_status
    where id = v_alloc.transaction_id;
  end loop;

  if not v_any then
    raise exception 'This payment cannot be undone (it was recorded before undo support, or was already undone)';
  end if;

  delete from public.payments
  where id = p_payment_id and store_id = p_store_id
  returning amount into v_amount;

  if not found then
    raise exception 'Payment not found';
  end if;

  insert into public.cash_transaction (store_id, type, direction, amount, date, note)
  values (p_store_id, 'credit_payment_void', 'OUT', v_amount, v_today,
          'Voided customer payment #' || p_payment_id);

  return v_amount;
end;
$$;
