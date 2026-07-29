-- Soft-deactivate products instead of deleting.
-- Run in Supabase SQL editor if not already applied.

alter table product
  add column if not exists is_active boolean not null default true;
