-- No "..", ".", or empty folder names in photo file names and photo paths (2026-12-20). Safe to run twice.
--
-- Found by running the storage check against the real project: Storage accepted a file named
-- "<own id>/../<other id>/x.jpg" (sent as "..%2F"). The photo rule only looks at the FIRST folder name, which is the
-- uploader's own, so it let the file in. The file is one flat object inside the uploader's folder and reaches nobody
-- else's, but a client that tidies ".." away from a path could then be pointed at another folder. Refused at both places:
-- the storage rule for new files, and a check on the path saved in the profile and member rows.
-- The pattern matches a folder name that is empty, "." or "..".

drop policy if exists avatars_insert on storage.objects;
create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text and name !~ '(^|/)(\.\.?)?(/|$)');

drop policy if exists avatars_update on storage.objects;
create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text and name !~ '(^|/)(\.\.?)?(/|$)');

-- NOT VALID: checks every new or changed row, and cannot fail on rows that already exist.
alter table public.member_accounts drop constraint if exists member_accounts_avatar_path_check;
alter table public.member_accounts add constraint member_accounts_avatar_path_check
  check (avatar_path is null or (char_length(avatar_path) <= 200 and avatar_path !~ '(^|/)(\.\.?)?(/|$)')) not valid;

alter table public.profiles drop constraint if exists profiles_avatar_path_check;
alter table public.profiles add constraint profiles_avatar_path_check
  check (avatar_path is null or (char_length(avatar_path) <= 200 and avatar_path !~ '(^|/)(\.\.?)?(/|$)')) not valid;
