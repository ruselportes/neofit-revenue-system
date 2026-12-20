-- Two small hardening steps found by the attack tests (2026-12-20). Safe to run twice.
--
-- 1. A member can write push_token and avatar_path in their own row, and nothing limited their length. One member could
--    store megabytes there; the daily reminder job reads every push token into memory, so a few members doing that would
--    stop the reminders for everyone. A real Expo push token is about 50 characters and a photo path about 60, so 200 is
--    generous. NOT VALID checks every new or changed row without failing on rows that already exist.
-- 2. gym_info was created after 0001 took the signed-out role's rights away, so it kept Supabase's default rights for
--    that role. No rule lets that role read the table, so nothing leaked, but it should hold no rights at all.

alter table public.member_accounts drop constraint if exists member_accounts_push_token_check;
alter table public.member_accounts add constraint member_accounts_push_token_check
  check (push_token is null or char_length(push_token) <= 200) not valid;

alter table public.member_accounts drop constraint if exists member_accounts_avatar_path_check;
alter table public.member_accounts add constraint member_accounts_avatar_path_check
  check (avatar_path is null or char_length(avatar_path) <= 200) not valid;

alter table public.profiles drop constraint if exists profiles_avatar_path_check;
alter table public.profiles add constraint profiles_avatar_path_check
  check (avatar_path is null or char_length(avatar_path) <= 200) not valid;

revoke all on public.gym_info from anon;
