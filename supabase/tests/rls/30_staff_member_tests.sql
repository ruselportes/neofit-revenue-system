-- Security and numbering tests for supabase/migrations/0005_staff_members.sql.
-- Runs after 20_profile_tests.sql and reuses its helpers and people.

-- Rows that exist when the migration runs came from the desktop, so they are not waiting for it. The fixtures were
-- added after the migration ran, so run its two backfill statements again and check what they leave.
update public.member_accounts set desk_applied_at = now() where desk_applied_at is null;
update public.member_payments set desk_applied_at = now() where desk_applied_at is null;
do $$ begin
  perform t.eq((select count(*) from public.member_accounts where desk_applied_at is null), 0, 'members that existed before the migration are marked as applied by the desktop');
  perform t.eq((select count(*) from public.member_payments where desk_applied_at is null), 0, 'payments that existed before the migration are marked as applied by the desktop');
end $$;

-- ---------------------------------------------------------------------------
-- Who can read the staff view
-- ---------------------------------------------------------------------------
do $$ begin
  perform t.login('staffa');
  perform t.eq(t.count('select 1 from public.staff_members'), 2, 'active staff see every member through the view');
  perform t.eq(t.count('select 1 from public.member_accounts'), 0, 'staff still cannot read the member table itself');
  perform t.denied('select push_token from public.staff_members', 'the view does not show push tokens');
  perform t.denied('select user_id from public.staff_members', 'the view does not show sign-in ids');
  perform t.denied('update public.staff_members set name = ''X''', 'staff cannot change members through the view');
  perform t.denied('delete from public.staff_members', 'staff cannot delete members through the view');
  perform t.logout();

  perform t.login('m1');
  perform t.eq(t.count('select 1 from public.staff_members'), 0, 'a member sees nothing in the staff view');
  perform t.logout();

  perform t.login('disabled');
  perform t.eq(t.count('select 1 from public.staff_members'), 0, 'a disabled account sees nothing in the staff view');
  perform t.logout();

  perform t.as_anon();
  perform t.denied('select 1 from public.staff_members', 'signed-out visitors cannot read the staff view');
  perform t.logout();

  perform t.login('owner');
  perform t.eq(t.count('select 1 from public.staff_members'), 2, 'the owner sees every member through the view');
  perform t.logout();
end $$;

-- ---------------------------------------------------------------------------
-- Only the service role may add or renew
-- ---------------------------------------------------------------------------
do $$ begin
  perform t.login('staffa');
  perform t.denied('select public.desk_add_member(''{}''::jsonb)', 'staff cannot call desk_add_member directly');
  perform t.denied('select public.desk_renew_member(''{}''::jsonb)', 'staff cannot call desk_renew_member directly');
  perform t.logout();
  perform t.login('owner');
  perform t.denied('select public.desk_add_member(''{}''::jsonb)', 'even the owner''s phone session cannot call desk_add_member directly');
  perform t.logout();
  perform t.as_anon();
  perform t.denied('select public.desk_add_member(''{}''::jsonb)', 'signed-out visitors cannot call desk_add_member');
  perform t.logout();
end $$;

-- ---------------------------------------------------------------------------
-- Adding members: numbers, receipts, empty emails
-- ---------------------------------------------------------------------------
create table t.out (k text primary key, v jsonb);
grant all on t.out to public;

do $$
declare r jsonb;
begin
  set local role service_role;
  -- paid_at 23:30 UTC on the 11th is 07:30 on the 12th in Manila: the receipt takes the Manila day.
  r := public.desk_add_member(jsonb_build_object(
    'name', 'Walk In One', 'email', '', 'contact', '0917 111 2222', 'plan', 'Regular Plan - Monthly (No Treadmill)', 'status', 'Active',
    'joined_date', '2026-12-12', 'period_start', '2026-12-12', 'period_end', '2027-01-11', 'amount', 700,
    'paid_at', '2026-12-11T23:30:00Z', 'by', t.id('staffa')));
  insert into t.out values ('one', r);
  r := public.desk_add_member(jsonb_build_object(
    'name', 'Walk In Two', 'email', null, 'plan', 'Regular Plan - Daily (No Treadmill)', 'status', 'Active',
    'joined_date', '2026-12-12', 'period_start', '2026-12-12', 'period_end', '2026-12-12', 'amount', 70,
    'paid_at', '2026-12-12T02:00:00Z', 'by', t.id('staffa')));
  insert into t.out values ('two', r);
  reset role;
end $$;

do $$ begin
  perform t.eq((select count(*) from public.member_accounts where email is null), 2, 'two members without an email address can both be saved');
  perform t.eq((select count(*) from public.member_accounts where member_id = 'M-003'), 1, 'the first staff member gets the next number after the highest one (M-003)');
  perform t.eq((select count(*) from public.member_accounts where member_id = 'M-004'), 1, 'the second gets M-004');
  perform t.eq((select count(*) from public.member_payments where receipt_no = '2026-1212-S01'), 1, 'the receipt uses the Manila day and an S number');
  perform t.eq((select count(*) from public.member_payments where receipt_no = '2026-1212-S02'), 1, 'the next receipt that day is S02');
  perform t.eq((select count(*) from public.member_accounts where desk_applied_at is null and created_by = t.id('staffa')), 2, 'new staff members wait for the desktop');
  perform t.eq((select count(*) from public.member_payments where desk_applied_at is null and recorded_by = t.id('staffa')), 2, 'new staff payments wait for the desktop');
  perform t.eq((select count(*) from public.member_accounts where contact = '0917 111 2222'), 1, 'the contact number is kept');
end $$;

do $$ begin
  set local role service_role;
  perform t.denied(format($q$select public.desk_add_member(jsonb_build_object('name','Dup','email',%L,'plan','p','status','Active','joined_date','2026-12-12','period_start','2026-12-12','period_end','2026-12-12','amount',1,'paid_at','2026-12-12T02:00:00Z','by', null))$q$,
    upper((select email from public.member_accounts where email is not null order by member_id limit 1))), 'a second member with the same email, in any letter case, is refused');
  perform t.denied($q$select public.desk_add_member(jsonb_build_object('name','Bad','contact','abc','plan','p','status','Active','joined_date','2026-12-12','period_start','2026-12-12','period_end','2026-12-12','amount',1,'paid_at','2026-12-12T02:00:00Z','by', null))$q$, 'a contact number with letters is refused');
  perform t.denied($q$select public.desk_add_member(jsonb_build_object('name','Zero','plan','p','status','Active','joined_date','2026-12-12','period_start','2026-12-12','period_end','2026-12-12','amount',0,'paid_at','2026-12-12T02:00:00Z','by', null))$q$, 'a payment of zero is refused');
  reset role;
  -- the failed attempts above rolled back, so no number was used up
  perform t.eq((select count(*) from public.member_accounts where member_id = 'M-005'), 0, 'a refused add leaves no member behind');
end $$;

-- ---------------------------------------------------------------------------
-- Renewing
-- ---------------------------------------------------------------------------
do $$
declare acct uuid := (select (v -> 'account' ->> 'id')::uuid from t.out where k = 'one');
begin
  set local role service_role;
  perform public.desk_renew_member(jsonb_build_object(
    'account_id', acct, 'plan', 'Regular Plan - Monthly (No Treadmill)', 'status', 'Active', 'expected_expiry', '2027-01-11',
    'period_start', '2027-01-12', 'period_end', '2027-02-11', 'amount', 700, 'paid_at', '2026-12-12T03:00:00Z', 'by', t.id('staffb')));
  reset role;
  perform t.eq((select count(*) from public.member_accounts where id = acct and expiry_date = '2027-02-11' and desk_applied_at is null), 1, 'a renewal moves the expiry date and marks the member as waiting for the desktop');
  perform t.eq((select count(*) from public.member_payments where account_id = acct), 2, 'the member now has two payments');
  perform t.eq((select count(*) from public.member_payments where receipt_no = '2026-1212-S03'), 1, 'the renewal receipt continues the day''s numbering');

  set local role service_role;
  perform t.denied(format($q$select public.desk_renew_member(jsonb_build_object('account_id', %L, 'plan','p','status','Active','expected_expiry','2027-01-11','period_start','2027-01-12','period_end','2027-02-11','amount',700,'paid_at','2026-12-12T03:00:00Z','by', null))$q$, acct),
    'renewing from an old expiry date (two people at once) is refused');
  perform t.denied($q$select public.desk_renew_member(jsonb_build_object('account_id', gen_random_uuid(), 'plan','p','status','Active','expected_expiry',null,'period_start','2027-01-12','period_end','2027-02-11','amount',700,'paid_at','2026-12-12T03:00:00Z','by', null))$q$,
    'renewing a member that does not exist is refused');
  reset role;
  perform t.eq((select count(*) from public.member_payments where account_id = acct), 2, 'a refused renewal adds no payment');
end $$;

-- The owner's desktop marks rows as applied.
do $$ begin
  perform t.login('owner');
  perform t.rows('update public.member_accounts set desk_applied_at = now() where desk_applied_at is null', 2, 'the owner can mark staff-created members as applied');
  perform t.rows('update public.member_payments set desk_applied_at = now() where desk_applied_at is null', 3, 'the owner can mark staff-created payments as applied');
  perform t.logout();
  perform t.login('m1');
  perform t.denied(format('update public.member_accounts set desk_applied_at = null where id = %L', t.id('acct1')), 'a member cannot reset the desktop mark');
  perform t.logout();
end $$;

-- A member changes their own email: the sign-in service updates auth.users, and the member record follows.
update public.member_accounts set desk_applied_at = now() where id = t.id('acct1');
update auth.users set email = 'm1.new@example.com' where id = t.id('m1');
do $$ begin
  perform t.eq((select count(*) from public.member_accounts where id = t.id('acct1') and email = 'm1.new@example.com' and desk_applied_at is null), 1,
    'a changed sign-in email reaches the member record and waits for the desktop');
  perform t.eq((select count(*) from public.member_accounts where email = 'm1.new@example.com'), 1, 'no other member record changes');
end $$;

-- A desktop that still holds the old address cannot put it back (the service role does this write).
update public.member_accounts set email = 'm1@example.com', name = 'Member One', desk_applied_at = now() where id = t.id('acct1');
do $$ begin
  perform t.eq((select count(*) from public.member_accounts where id = t.id('acct1') and email = 'm1.new@example.com' and desk_applied_at is null), 1,
    'an old email from the desktop is ignored and the desktop is told to take the new one');
end $$;
-- A record with no sign-in yet may still be corrected.
update public.member_accounts set user_id = null where id = t.id('acct2');
update public.member_accounts set email = 'typo.fixed@example.com' where id = t.id('acct2');
do $$ begin
  perform t.eq((select count(*) from public.member_accounts where id = t.id('acct2') and email = 'typo.fixed@example.com'), 1, 'a member with no sign-in can have the address corrected');
end $$;

do $$ begin raise notice 'ALL STAFF MEMBER CHECKS PASSED'; end $$;
