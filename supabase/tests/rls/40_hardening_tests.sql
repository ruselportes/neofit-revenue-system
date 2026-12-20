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

do $$ begin raise notice 'ALL HARDENING CHECKS PASSED'; end $$;
