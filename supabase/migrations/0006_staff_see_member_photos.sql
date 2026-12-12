-- Staff see member photos in the Members list.
--   * the staff_members view gains avatar_path
--   * staff (and the owner) may read photo files that belong to a member's sign-in account (not other staff's photos)
-- Safe to run twice.

create or replace view public.staff_members with (security_barrier = true) as
  select a.id, a.member_id, a.name, a.contact, a.email, a.plan, a.status, a.joined_date, a.expiry_date,
         a.invited_at, (a.user_id is not null) as has_signed_in, a.desk_applied_at, a.avatar_path
  from public.member_accounts a
  where public.is_staff_or_owner();

revoke all on public.staff_members from anon, authenticated, public;
grant select on public.staff_members to authenticated;

-- True when the folder name is a member's sign-in id. Runs with the owner's rights because staff cannot read member_accounts.
create or replace function public.is_member_photo_folder(folder text)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.member_accounts m where m.user_id::text = folder);
$$;
revoke all on function public.is_member_photo_folder(text) from public, anon;
grant execute on function public.is_member_photo_folder(text) to authenticated;

drop policy if exists avatars_select_staff on storage.objects;
create policy avatars_select_staff on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and public.is_staff_or_owner()
    and public.is_member_photo_folder((storage.foldername(name))[1])
  );
