-- Retire the legacy user.store_id column. NOT yet applied: run in the SQL editor.
--
-- Store membership now lives only in public.user_store (multi-store.sql).
-- Checked first: nothing but this column's own foreign key and index depend
-- on it, no policy or function reads it, and every seller already has at
-- least one user_store row. The app code no longer selects or writes it.
--
-- Run this AFTER the app code that stops reading the column is in place.

alter table public."user" drop column if exists store_id;
