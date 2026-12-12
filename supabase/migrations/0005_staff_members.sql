-- Staff add members and renew them from the phone (2026-12-12).
--   The cloud becomes a record of EVERY member, not only invited ones. The desktop sends all of its members and
--   payments, and copies down what staff add on the phone. Staff never write the tables directly: the member-desk
--   Edge Function (service role) calls the two functions below, which hand out the member number and the receipt
--   number under a lock. Staff read members through the view staff_members, which leaves out push tokens and sign-in ids.
-- Safe to run twice.

-- ---------------------------------------------------------------------------
-- Members without an email address are allowed (they cannot sign in to the member app until one is added)
-- ---------------------------------------------------------------------------
alter table public.member_accounts alter column email drop not null;
drop index if exists public.member_accounts_email_key;
create unique index if not exists member_accounts_email_key on public.member_accounts (lower(email)) where email is not null;

-- ---------------------------------------------------------------------------
-- "Waiting for the desktop": null until the desktop has applied a row that staff created or changed
-- ---------------------------------------------------------------------------
alter table public.member_accounts add column if not exists desk_applied_at timestamptz;
alter table public.member_accounts add column if not exists created_by uuid references public.profiles (id) on delete set null;
alter table public.member_payments add column if not exists desk_applied_at timestamptz;
alter table public.member_payments add column if not exists recorded_by uuid references public.profiles (id) on delete set null;

-- Everything that exists now came from the desktop.
update public.member_accounts set desk_applied_at = now() where desk_applied_at is null;
update public.member_payments set desk_applied_at = now() where desk_applied_at is null;

create index if not exists member_accounts_waiting_idx on public.member_accounts (id) where desk_applied_at is null;
create index if not exists member_payments_waiting_idx on public.member_payments (id) where desk_applied_at is null;

-- ---------------------------------------------------------------------------
-- What staff may see of a member
-- ---------------------------------------------------------------------------
-- Runs with the view owner's rights (it is not security_invoker), so staff need no policy on member_accounts. The
-- WHERE clause is the only door: an active staff member or owner.
create or replace view public.staff_members with (security_barrier = true) as
  select a.id, a.member_id, a.name, a.contact, a.email, a.plan, a.status, a.joined_date, a.expiry_date,
         a.invited_at, (a.user_id is not null) as has_signed_in, a.desk_applied_at
  from public.member_accounts a
  where public.is_staff_or_owner();

-- A plain view can be written through, and Supabase grants new views to every API role, so take everything away first.
revoke all on public.staff_members from anon, authenticated, public;
grant select on public.staff_members to authenticated;

-- ---------------------------------------------------------------------------
-- Add a member with the first payment, or renew a member: one transaction, numbers handed out under a lock
-- ---------------------------------------------------------------------------
-- The Manila calendar day decides the receipt number, like the desktop does with its local clock.
create or replace function public.desk_add_member(p jsonb)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_account public.member_accounts;
  v_payment public.member_payments;
  v_number int;
  v_paid timestamptz := (p ->> 'paid_at')::timestamptz;
  v_day text := to_char(v_paid at time zone 'Asia/Manila', 'YYYY-MMDD');
  v_seq int;
begin
  perform pg_advisory_xact_lock(hashtext('neofit_desk_numbers'));

  select coalesce(max((regexp_match(member_id, '^M-(\d+)$'))[1]::int), 0) + 1 into v_number from public.member_accounts;
  select count(*) + 1 into v_seq from public.member_payments where receipt_no like v_day || '-S%';

  insert into public.member_accounts (id, member_id, name, email, contact, plan, status, joined_date, expiry_date, created_by)
  values (gen_random_uuid(), 'M-' || lpad(v_number::text, 3, '0'), p ->> 'name', nullif(p ->> 'email', ''),
          nullif(p ->> 'contact', ''), p ->> 'plan', p ->> 'status', (p ->> 'joined_date')::date,
          (p ->> 'period_end')::date, (p ->> 'by')::uuid)
  returning * into v_account;

  insert into public.member_payments (id, account_id, receipt_no, amount, plan, period_start, period_end, paid_at, recorded_by)
  values (gen_random_uuid(), v_account.id, v_day || '-S' || lpad(v_seq::text, 2, '0'), (p ->> 'amount')::numeric, p ->> 'plan',
          (p ->> 'period_start')::date, (p ->> 'period_end')::date, v_paid, (p ->> 'by')::uuid)
  returning * into v_payment;

  return jsonb_build_object('account', to_jsonb(v_account), 'payment', to_jsonb(v_payment));
end;
$$;

create or replace function public.desk_renew_member(p jsonb)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_account public.member_accounts;
  v_payment public.member_payments;
  v_paid timestamptz := (p ->> 'paid_at')::timestamptz;
  v_day text := to_char(v_paid at time zone 'Asia/Manila', 'YYYY-MMDD');
  v_seq int;
begin
  perform pg_advisory_xact_lock(hashtext('neofit_desk_numbers'));

  select * into v_account from public.member_accounts where id = (p ->> 'account_id')::uuid for update;
  if not found then raise exception 'Member not found.' using errcode = 'P0002'; end if;
  -- Two people renewing the same member at the same moment: the second must look again.
  if v_account.expiry_date is distinct from nullif(p ->> 'expected_expiry', '')::date then
    raise exception 'This member was just renewed. Refresh the list and try again.' using errcode = '40001';
  end if;

  select count(*) + 1 into v_seq from public.member_payments where receipt_no like v_day || '-S%';

  insert into public.member_payments (id, account_id, receipt_no, amount, plan, period_start, period_end, paid_at, recorded_by)
  values (gen_random_uuid(), v_account.id, v_day || '-S' || lpad(v_seq::text, 2, '0'), (p ->> 'amount')::numeric, p ->> 'plan',
          (p ->> 'period_start')::date, (p ->> 'period_end')::date, v_paid, (p ->> 'by')::uuid)
  returning * into v_payment;

  -- desk_applied_at back to null: the desktop reads the new plan and dates from this row.
  update public.member_accounts
     set plan = p ->> 'plan', status = p ->> 'status', expiry_date = (p ->> 'period_end')::date,
         desk_applied_at = null, updated_at = now()
   where id = v_account.id
   returning * into v_account;

  return jsonb_build_object('account', to_jsonb(v_account), 'payment', to_jsonb(v_payment));
end;
$$;

-- Only the Edge Function (service role) may call them.
revoke all on function public.desk_add_member(jsonb) from public, anon, authenticated;
revoke all on function public.desk_renew_member(jsonb) from public, anon, authenticated;
grant execute on function public.desk_add_member(jsonb) to service_role;
grant execute on function public.desk_renew_member(jsonb) to service_role;
