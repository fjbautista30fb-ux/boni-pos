-- Run in Supabase if category.icon is not already added.
alter table category
  add column if not exists icon text;
