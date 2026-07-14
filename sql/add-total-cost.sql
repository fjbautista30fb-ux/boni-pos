-- Run once in Supabase SQL editor.
alter table transaction
  add column if not exists total_cost numeric(12, 2) not null default 0;

update transaction t
set total_cost = coalesce((
  select sum(ti.quantity * p.cost)
  from transaction_item ti
  join product p on p.id = ti.product_id
  where ti.transaction_id = t.id
), 0);
