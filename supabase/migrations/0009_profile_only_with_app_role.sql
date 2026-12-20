-- A sign-in account gets a profile (so staff or owner rights) only when a trusted caller says so (2026-12-20).
--
-- Until now the trigger made EVERY new sign-in account a staff profile unless its email belonged to a member. That was
-- safe only while "Allow new users to sign up" is OFF in the Supabase dashboard: with sign-up on, a stranger holding the
-- public key could register and become staff (read every member's contact details and the logbook, add and renew
-- members). Now the profile is made only when the account carries a role in app metadata. App metadata can be set only
-- with the service role (the staff-access function) or in the SQL editor, never by the person signing up, so a wrong
-- dashboard setting can no longer open the door.
--
-- Deploy order (each step is safe on its own):
--   1. deploy the staff-access function (it now sends app_metadata.role = 'staff'; the old trigger ignores it)
--   2. run this migration
-- Existing profiles are not touched. Safe to run twice.

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  wanted text := coalesce(new.raw_app_meta_data ->> 'role', '');
begin
  if coalesce(new.raw_app_meta_data ->> 'kind', '') = 'member'
     or exists (select 1 from public.member_accounts m where lower(m.email) = lower(new.email)) then
    return new;
  end if;
  if wanted not in ('staff', 'owner') then
    return new; -- no trusted role: a sign-in that opens nothing
  end if;

  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), new.email),
    wanted
  );
  return new;
end;
$$;
