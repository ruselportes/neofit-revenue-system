-- Tests for supabase/migrations/0008_limit_member_text_and_gym_info_grants.sql.
-- Runs after 30_staff_member_tests.sql and reuses its helpers and people.

do $$ begin
  -- A member can write these two columns of their own row, so they must be short: the daily reminder job reads every
  -- push token into memory, and the phone reads the photo path.
  perform t.login('m1');
  perform t.denied('update public.member_accounts set push_token = repeat(''x'', 201) where user_id = auth.uid()', 'a member cannot store a push token longer than 200 characters');
  perform t.denied('update public.member_accounts set push_token = repeat(''x'', 2 * 1024 * 1024) where user_id = auth.uid()', 'a member cannot store a 2 MB push token');
  perform t.denied('update public.member_accounts set avatar_path = auth.uid()::text || ''/'' || repeat(''a'', 300) where user_id = auth.uid()', 'a member cannot store a photo path longer than 200 characters');
  perform t.rows('update public.member_accounts set push_token = ''ExponentPushToken[abcdefghijklmnopqrstuv]'' where user_id = auth.uid()', 1, 'a normal Expo push token is still accepted');
  perform t.rows('update public.member_accounts set avatar_path = auth.uid()::text || ''/1767225600000.jpg'' where user_id = auth.uid()', 1, 'a normal photo path is still accepted');
  perform t.logout();

  perform t.login('staffa');
  perform t.denied('update public.profiles set avatar_path = auth.uid()::text || ''/'' || repeat(''a'', 300) where id = auth.uid()', 'staff cannot store a photo path longer than 200 characters');
  perform t.rows('update public.profiles set avatar_path = auth.uid()::text || ''/1767225600000.jpg'' where id = auth.uid()', 1, 'a normal staff photo path is still accepted');
  perform t.logout();

  -- The signed-out role has no rights on the gym information (it could read nothing anyway, because no rule lets it).
  perform t.eq(case when has_table_privilege('anon', 'public.gym_info', 'select,insert,update,delete') then 1 else 0 end, 0, 'the signed-out role holds no right on the gym information');
  perform t.login('m1');
  perform t.eq(t.count('select 1 from public.gym_info'), 1, 'a signed-in member can still read the gym information');
  perform t.logout();
  perform t.login('owner');
  perform t.rows('update public.gym_info set note = ''Open on holidays'' where id = 1', 1, 'the owner can still change the gym information');
  perform t.logout();
end $$;


-- Migration 0009: a sign-in account gets a profile only when the owner's function (or the SQL editor) sets a role in app
-- metadata. A stranger who registers themselves, if sign-up were ever switched on by mistake, gets no profile and so
-- no staff rights. They can only put values in user_metadata, which the database never trusts.
insert into t.ids values ('stranger', gen_random_uuid()), ('stranger2', gen_random_uuid()), ('addedowner', gen_random_uuid());
insert into auth.users (id, email) values (t.id('stranger'), 'stranger@neofit.test');
insert into auth.users (id, email, raw_user_meta_data) values (t.id('stranger2'), 'stranger2@neofit.test', '{"role":"owner","full_name":"Stranger"}');
insert into auth.users (id, email, raw_app_meta_data) values (t.id('addedowner'), 'addedowner@neofit.test', '{"role":"owner"}');
do $$ begin
  perform t.eq((select count(*) from public.profiles where id = t.id('stranger')), 0, 'a self-registered account gets no profile');
  perform t.eq((select count(*) from public.profiles where id = t.id('stranger2')), 0, 'a self-registered account that types "owner" into user_metadata gets no profile');
  perform t.eq((select count(*) from public.profiles where id = t.id('addedowner') and role = 'owner'), 1, 'an account made with the owner role in app metadata is an owner');
  perform t.login('stranger');
  perform t.eq(t.count('select 1 from public.staff_members'), 0, 'the stranger sees no member in the staff view');
  perform t.eq(t.count('select 1 from public.logbook_uploads'), 0, 'the stranger sees no logbook page');
  perform t.eq(t.count('select 1 from public.profiles'), 0, 'the stranger sees no profile');
  perform t.logout();
  perform t.eq((select count(*) from public.profiles where role = 'staff' and email = 'a@neofit.test'), 1, 'staff made with the staff role in app metadata still get a profile');
end $$;

-- Migration 0010: no ".." in photo file names or photo paths. Storage accepted the name "<own id>/../<other id>/x.jpg"
-- (found by running the storage check against the real project): its first folder is the uploader's own, so the rule let
-- it in, and a client that tidies ".." away would then reach another folder.
do $$ begin
  insert into storage.buckets (id, name, public) values ('avatars', 'avatars', false) on conflict do nothing;
  perform t.login('m1');
  perform t.denied('insert into storage.objects (bucket_id, name) values (''avatars'', auth.uid()::text || ''/../'' || gen_random_uuid()::text || ''/x.jpg'')', 'a file name that climbs out of the folder with ".." is refused');
  perform t.denied('insert into storage.objects (bucket_id, name) values (''avatars'', auth.uid()::text || ''/./x.jpg'')', 'a file name with a "." folder is refused');
  perform t.denied('insert into storage.objects (bucket_id, name) values (''avatars'', auth.uid()::text || ''//x.jpg'')', 'a file name with an empty folder is refused');
  perform t.rows('insert into storage.objects (bucket_id, name) values (''avatars'', auth.uid()::text || ''/1767225600000.jpg'')', 1, 'a normal photo file name is still accepted');
  perform t.denied('update public.member_accounts set avatar_path = auth.uid()::text || ''/../'' || gen_random_uuid()::text || ''/x.jpg'' where user_id = auth.uid()', 'a photo path with ".." is refused');
  perform t.denied('update public.member_accounts set avatar_path = auth.uid()::text || ''//x.jpg'' where user_id = auth.uid()', 'a photo path with an empty folder is refused');
  perform t.rows('update public.member_accounts set avatar_path = auth.uid()::text || ''/1767225600001.jpg'' where user_id = auth.uid()', 1, 'a normal photo path is accepted');
  perform t.logout();
  perform t.login('staffa');
  perform t.denied('update public.profiles set avatar_path = auth.uid()::text || ''/../'' || gen_random_uuid()::text || ''/x.jpg'' where id = auth.uid()', 'a staff photo path with ".." is refused');
  perform t.logout();
end $$;
do $$ begin raise notice 'ALL HARDENING CHECKS PASSED'; end $$;
