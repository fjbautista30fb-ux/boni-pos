-- Seller self sign-up with admin approval.
--
-- * "user".status: 'pending' (just signed up), 'approved', 'rejected'.
--   Existing users are backfilled as 'approved'.
-- * An after-insert trigger on auth.users creates the profile row for every new
--   login. The role is ALWAYS 'seller' and the row starts inactive + pending, so
--   every existing RLS policy / proxy check (they require is_active = true)
--   keeps a pending user out with no other change. Admin-created logins go
--   through the same trigger; the admin's createUser action then promotes the
--   row (role, status, is_active, stores).
-- * The store name typed at sign-up (raw_user_meta_data.store_name) becomes an
--   inactive store linked to the pending user (user.requested_store_id +
--   user_store). Approving activates it; rejecting deletes it.
-- Metadata comes from the browser, so it is trimmed and length-limited here and
-- never used for the role.
-- Requires multi-store.sql (user_store, private schema).

alter table public."user"
  add column if not exists status text not null default 'approved',
  add column if not exists requested_store_id bigint references public.store (id) on delete set null;

alter table public."user" drop constraint if exists user_status_check;
alter table public."user" add constraint user_status_check
  check (status in ('pending', 'approved', 'rejected'));

-- Backfill is done by the default above; from now on new rows start pending.
alter table public."user" alter column status set default 'pending';

create index if not exists user_status_idx on public."user" (status);
create index if not exists user_requested_store_idx on public."user" (requested_store_id);

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name       text := nullif(left(btrim(coalesce(new.raw_user_meta_data ->> 'name', '')), 100), '');
  v_store_name text := nullif(left(btrim(coalesce(new.raw_user_meta_data ->> 'store_name', '')), 80), '');
  v_store_id   bigint;
begin
  if v_store_name is not null then
    insert into public.store (store_name, is_active)
    values (v_store_name, false)
    returning id into v_store_id;
  end if;

  insert into public."user" (uuid, role, is_active, status, name, requested_store_id)
  values (new.id, 'seller', false, 'pending', v_name, v_store_id);

  if v_store_id is not null then
    insert into public.user_store (user_id, store_id) values (new.id, v_store_id);
  end if;

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();
