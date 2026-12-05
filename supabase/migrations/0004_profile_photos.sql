-- Profile pictures and self-service details (2026-12-05).
--   Members: change their photo and contact number from the phone. The desktop pulls these changes back into its own
--            member record (it stays the source of truth) and clears the "waiting" marks.
--   Staff and the owner: change their photo and their name.
-- Photos live in a PRIVATE storage bucket "avatars", one folder per sign-in account: avatars/<auth uid>/<time>.jpg.
-- Everyone reads and writes only their own folder; the owner can read every folder (Staff tab, desktop pull).
-- Safe to run twice.

-- ---------------------------------------------------------------------------
-- Storage bucket
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 1048576, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg'];

drop policy if exists avatars_select on storage.objects;
create policy avatars_select on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_owner()));

drop policy if exists avatars_insert on storage.objects;
create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists avatars_update on storage.objects;
create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists avatars_delete on storage.objects;
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------------
-- Columns
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists avatar_path text;

alter table public.member_accounts add column if not exists avatar_path text;
alter table public.member_accounts add column if not exists contact text;
-- Set (by the trigger below) when the MEMBER changes the value; the desktop applies the change and clears it.
alter table public.member_accounts add column if not exists contact_changed_at timestamptz;
alter table public.member_accounts add column if not exists avatar_changed_at timestamptz;

-- Same rule as the desktop: digits with an optional leading + and spaces, dashes or brackets; 7 to 15 digits. Or empty.
alter table public.member_accounts drop constraint if exists member_accounts_contact_check;
alter table public.member_accounts add constraint member_accounts_contact_check check (
  contact is null or contact = '' or (
    contact ~ '^[+(]?[0-9][0-9 ()-]*$'
    and char_length(regexp_replace(contact, '[^0-9]', '', 'g')) between 7 and 15
  )
);

alter table public.profiles drop constraint if exists profiles_full_name_check;
alter table public.profiles add constraint profiles_full_name_check check (char_length(btrim(full_name)) between 2 and 100);

-- ---------------------------------------------------------------------------
-- Guards
-- ---------------------------------------------------------------------------
-- A member may change only push_token, contact and avatar_path in their own row. A change to contact or avatar_path
-- marks it as waiting for the desktop; the member cannot set or clear those marks. A photo path must be in the
-- member's own folder, so nobody can point their row at someone else's picture.
create or replace function public.guard_member_account_update()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is not null and not public.is_owner() then
    if (to_jsonb(new) - 'push_token' - 'updated_at' - 'contact' - 'avatar_path' - 'contact_changed_at' - 'avatar_changed_at')
       is distinct from
       (to_jsonb(old) - 'push_token' - 'updated_at' - 'contact' - 'avatar_path' - 'contact_changed_at' - 'avatar_changed_at') then
      raise exception 'Members can only change their push token, contact number and photo.' using errcode = '42501';
    end if;
    if new.avatar_path is not null and new.avatar_path not like auth.uid()::text || '/%' then
      raise exception 'The photo must be in your own folder.' using errcode = '42501';
    end if;
    new.contact_changed_at := case when new.contact is distinct from old.contact then now() else old.contact_changed_at end;
    new.avatar_changed_at := case when new.avatar_path is distinct from old.avatar_path then now() else old.avatar_changed_at end;
  end if;
  return new;
end;
$$;

-- Staff and the owner may change their own name and photo; only an owner changes role, status or email.
create or replace function public.guard_profile_update()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is not null and not public.is_owner() then
    if new.id is distinct from old.id
       or new.email is distinct from old.email
       or new.role is distinct from old.role
       or new.is_active is distinct from old.is_active then
      raise exception 'Only an owner can change a profile''s role or status.' using errcode = '42501';
    end if;
  end if;
  if auth.uid() is not null and new.avatar_path is distinct from old.avatar_path
     and new.avatar_path is not null and new.avatar_path not like new.id::text || '/%' then
    raise exception 'The photo must be in the account''s own folder.' using errcode = '42501';
  end if;
  return new;
end;
$$;
