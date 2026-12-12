-- Security tests for supabase/migrations/0004_profile_photos.sql (photos, member contact, staff names).
-- Runs after 10_rls_tests.sql and reuses its helpers and people.

-- ---------------------------------------------------------------------------
-- Members: contact number and photo
-- ---------------------------------------------------------------------------
do $$ begin
  perform t.login('m1');
  perform t.rows(format('update public.member_accounts set contact = ''0917 123 4567'' where id = %L', t.id('acct1')), 1, 'a member can change their contact number');
  perform t.denied(format('update public.member_accounts set contact = ''call me'' where id = %L', t.id('acct1')), 'a contact with letters is refused by the database');
  perform t.denied(format('update public.member_accounts set contact = ''123'' where id = %L', t.id('acct1')), 'a contact with too few digits is refused');
  perform t.rows(format('update public.member_accounts set avatar_path = %L where id = %L', t.id('m1')::text || '/1.jpg', t.id('acct1')), 1, 'a member can set a photo in their own folder');
  perform t.denied(format('update public.member_accounts set avatar_path = %L where id = %L', t.id('m2')::text || '/1.jpg', t.id('acct1')), 'a member cannot point their row at someone else''s photo');
  perform t.denied(format('update public.member_accounts set contact = ''0917 000 0000'', name = ''Someone Else'' where id = %L', t.id('acct1')), 'a member cannot sneak a name change in with the contact');
  perform t.rows(format('update public.member_accounts set contact_changed_at = null, avatar_changed_at = null where id = %L', t.id('acct1')), 1, 'a member''s try to clear the waiting marks runs');
  perform t.logout();
end $$;

do $$ begin
  perform t.eq((select count(*) from public.member_accounts where id = t.id('acct1') and contact_changed_at is not null and avatar_changed_at is not null), 1,
    'the member''s changes stay marked as waiting for the desktop (the member cannot clear the marks)');
  -- The desktop (owner) applies them and clears the marks; its own writes never mark anything as waiting.
  perform t.login('owner');
  perform t.rows(format('update public.member_accounts set contact_changed_at = null, avatar_changed_at = null where id = %L', t.id('acct1')), 1, 'the owner clears the waiting marks');
  perform t.rows(format('update public.member_accounts set contact = ''0918 222 3333'' where id = %L', t.id('acct2')), 1, 'the owner publishes a contact number');
  perform t.logout();
  perform t.eq((select count(*) from public.member_accounts where id = t.id('acct2') and contact_changed_at is null), 1, 'an owner''s change is not marked as waiting');
end $$;

-- ---------------------------------------------------------------------------
-- Staff: name and photo
-- ---------------------------------------------------------------------------
do $$ begin
  perform t.login('staffa');
  perform t.rows(format('update public.profiles set full_name = ''Ana Reyes'' where id = %L', t.id('staffa')), 1, 'staff can change their own name');
  perform t.rows(format('update public.profiles set avatar_path = %L where id = %L', t.id('staffa')::text || '/1.jpg', t.id('staffa')), 1, 'staff can set a photo in their own folder');
  perform t.denied(format('update public.profiles set avatar_path = %L where id = %L', t.id('staffb')::text || '/1.jpg', t.id('staffa')), 'staff cannot use another person''s photo');
  perform t.denied(format('update public.profiles set full_name = ''X'' where id = %L', t.id('staffa')), 'a one-letter name is refused');
  perform t.rows(format('update public.profiles set full_name = ''Hacker'' where id = %L', t.id('staffb')), 0, 'staff cannot rename someone else');
  perform t.logout();
end $$;

-- ---------------------------------------------------------------------------
-- Storage: avatars bucket
-- ---------------------------------------------------------------------------
insert into storage.objects (bucket_id, name) values
  ('avatars', (select t.id('staffa')::text || '/1.jpg')),
  ('avatars', (select t.id('m1')::text || '/1.jpg'));

do $$ begin
  perform t.eq((select count(*) from storage.buckets where id = 'avatars' and public = false), 1, 'the avatars bucket is private');

  perform t.login('m1');
  perform t.eq(t.count('select 1 from storage.objects where bucket_id = ''avatars'''), 1, 'a member sees only their own photo');
  perform t.rows(format('insert into storage.objects (bucket_id, name) values (''avatars'', %L)', t.id('m1')::text || '/2.jpg'), 1, 'a member can upload into their own folder');
  perform t.denied(format('insert into storage.objects (bucket_id, name) values (''avatars'', %L)', t.id('m2')::text || '/2.jpg'), 'a member cannot upload into someone else''s folder');
  perform t.rows(format('delete from storage.objects where name = %L', t.id('staffa')::text || '/1.jpg'), 0, 'a member cannot delete someone else''s photo');
  perform t.logout();

  -- staffa, not staffb: the earlier tests promote staffb to owner.
  perform t.login('staffa');
  perform t.eq(t.count('select 1 from storage.objects where bucket_id = ''avatars'''), 3, 'staff see their own photo and both of the member''s photos');
  perform t.eq(t.count(format('select 1 from storage.objects where bucket_id = ''avatars'' and name = %L', t.id('staffa')::text || '/1.jpg')), 1, 'staff see their own photo');
  perform t.logout();

  perform t.login('owner');
  perform t.eq(t.count('select 1 from storage.objects where bucket_id = ''avatars'''), 3, 'the owner can see every photo');
  perform t.logout();
end $$;

do $$ begin raise notice 'ALL PROFILE CHECKS PASSED'; end $$;
