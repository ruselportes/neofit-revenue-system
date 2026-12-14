-- A member changes their own sign-in email in the app (with a code sent by email). Their member record follows, and
-- is marked as waiting so the desktop takes the new address in.
-- Safe to run twice.

create or replace function public.handle_member_email_change()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  update public.member_accounts
     set email = new.email, desk_applied_at = null, updated_at = now()
   where user_id = new.id and lower(email) is distinct from lower(new.email);
  return new;
end;
$$;

drop trigger if exists on_auth_member_email_changed on auth.users;
create trigger on_auth_member_email_changed
  after update of email on auth.users
  for each row when (new.email is distinct from old.email)
  execute function public.handle_member_email_change();

-- Once a member has a sign-in, the record's email follows it. A desktop that still holds an old address cannot put it
-- back: the write keeps the sign-in email and is marked as waiting, so the desktop copies the right one down.
create or replace function public.keep_member_signin_email()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_signin text;
begin
  select email into v_signin from auth.users where id = new.user_id;
  if v_signin is not null and lower(v_signin) is distinct from lower(new.email) then
    new.email := v_signin;
    new.desk_applied_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists member_accounts_keep_signin_email on public.member_accounts;
create trigger member_accounts_keep_signin_email
  before update on public.member_accounts
  for each row when (new.user_id is not null)
  execute function public.keep_member_signin_email();
