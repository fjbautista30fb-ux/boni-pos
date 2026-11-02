-- Admin privacy: owners' money stays theirs. NOT yet applied: run in the SQL editor.
--
-- Admin runs the platform (accounts, stores, product catalog, stock fixes).
-- After this, admin can no longer read or write sales, customers/utang,
-- payments, expenses, the cash ledger, or stock-in (purchase cost) records.
-- Only the owner(s) assigned to a store can (private.is_store_member).
--
-- Admin KEEPS: store, user, user_store, product, category, stock_adjustment,
-- stock_movement (inventory support).

-- Sales
alter policy "Read transactions" on public.transaction
  using (private.is_store_member(store_id));

alter policy "Read transaction items" on public.transaction_item
  using (exists (select 1 from public.transaction t
                 where t.id = transaction_item.transaction_id
                   and private.is_store_member(t.store_id)));

-- Customers and utang payments
alter policy "Access customer select" on public.customer
  using (private.is_store_member(store_id));
alter policy "Access customer insert" on public.customer
  with check (private.is_store_member(store_id));
alter policy "Access customer update" on public.customer
  using (private.is_store_member(store_id))
  with check (private.is_store_member(store_id));

alter policy "Access payments select" on public.payments
  using (private.is_store_member(store_id));
alter policy "Access payments insert" on public.payments
  with check (private.is_store_member(store_id));

-- Expenses
alter policy "Access expense select" on public.expense
  using (private.is_store_member(store_id));
alter policy "Access expense insert" on public.expense
  with check (private.is_store_member(store_id));
alter policy "Access expense delete" on public.expense
  using (private.is_store_member(store_id));

-- Cash ledger and vault
alter policy "Access cash_transaction select" on public.cash_transaction
  using (private.is_store_member(store_id));
alter policy "Access cash_transaction insert" on public.cash_transaction
  with check (private.is_store_member(store_id));

-- Stock in (purchase cost = money spent; also writes to the cash ledger)
alter policy "Access stock_in select" on public.stock_in
  using (private.is_store_member(store_id));
alter policy "Access stock_in insert" on public.stock_in
  with check (private.is_store_member(store_id));
