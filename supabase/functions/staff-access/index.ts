// Edge Function: staff-access. Called by the owner from the desktop or the phone, with the owner's session.
//   add:    creates a staff sign-in account (already confirmed) and emails a sign-in code. The staff member signs in with
//           the code and creates their own password, so the owner never knows it. The profile is made by the
//           handle_new_user trigger with the role "staff" (taken from app_metadata, migration 0009).
//   resend: emails a new sign-in code to an active staff account (a lost code or a forgotten password).
// Disabling and enabling an account need no function: the owner updates profiles.is_active, which RLS allows.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { isAlreadyRegistered, mayManageMembers } from '../_shared/access.ts';
import { emailTakenMessage, parseStaffRequest } from '../_shared/staff.ts';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Sign in required.' }, 401);

  const caller = createClient(url, anonKey, { auth: { persistSession: false } });
  const { data: userData, error: userError } = await caller.auth.getUser(token);
  if (userError || !userData.user) return json({ error: 'Invalid or expired session.' }, 401);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data: me } = await admin.from('profiles').select('role, is_active').eq('id', userData.user.id).maybeSingle();
  if (!mayManageMembers(me)) return json({ error: 'Only the owner can manage staff accounts.' }, 403);

  const parsed = parseStaffRequest(await req.json().catch(() => null));
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  const request = parsed.value;

  const sendCode = async (email: string) => {
    const { error } = await caller.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    return error;
  };

  if (request.action === 'resend') {
    const { data: profile, error } = await admin
      .from('profiles')
      .select('id, email, role, is_active')
      .eq('id', request.profileId)
      .maybeSingle();
    if (error) return json({ error: error.message }, 500);
    if (!profile || profile.role !== 'staff') return json({ error: 'Staff account not found.' }, 404);
    if (!profile.is_active) return json({ error: 'This account is disabled. Enable it first.' }, 409);
    const codeError = await sendCode(profile.email);
    if (codeError) return json({ error: codeError.message }, 500);
    return json({ status: 'resent' });
  }

  // add: refuse an email that is already in use BEFORE creating the account. The trigger makes no profile for an
  // address in member_accounts, which would leave a sign-in that opens nothing.
  // ilike for a case-insensitive match; "_" and "%" are common in addresses, so they are matched literally.
  const pattern = request.email.replace(/[\\%_]/g, (c) => `\\${c}`);
  const [members, profiles] = await Promise.all([
    admin.from('member_accounts').select('id').ilike('email', pattern).limit(1),
    admin.from('profiles').select('id').ilike('email', pattern).limit(1),
  ]);
  if (members.error) return json({ error: members.error.message }, 500);
  if (profiles.error) return json({ error: profiles.error.message }, 500);
  const taken = emailTakenMessage({ member: (members.data ?? []).length > 0, staff: (profiles.data ?? []).length > 0 });
  if (taken) return json({ error: taken }, 409);

  const created = await admin.auth.admin.createUser({
    email: request.email,
    email_confirm: true,
    // The role goes in app metadata, which only this function can set: the database makes a profile only for an account
    // that carries one (migration 0009), so nobody can become staff by registering themselves.
    app_metadata: { role: 'staff' },
    user_metadata: { full_name: request.fullName },
  });
  if (created.error) {
    if (isAlreadyRegistered(created.error)) return json({ error: 'That email address already has an account. Use a different one.' }, 409);
    return json({ error: created.error.message }, 500);
  }
  const userId = created.data.user?.id;
  if (!userId) return json({ error: 'The account was not created.' }, 500);

  // Make the profile here, with the service role, instead of relying on the database trigger: the sign-in service may add
  // the app metadata in a second step, after the trigger has already run and seen no role. A profile made by the trigger
  // (id already there) is fine too.
  const made = await admin.from('profiles').insert({ id: userId, email: request.email, full_name: request.fullName, role: 'staff' });
  if (made.error && made.error.code !== '23505') {
    await admin.auth.admin.deleteUser(userId);
    return json({ error: 'The staff account could not be set up. Try again.' }, 500);
  }
  const { data: profile } = await admin.from('profiles').select('id').eq('id', userId).maybeSingle();
  if (!profile) {
    // The trigger did not make a staff profile, so this sign-in would open nothing: take it back.
    await admin.auth.admin.deleteUser(userId);
    return json({ error: 'The staff account could not be set up. Try again.' }, 500);
  }

  const codeError = await sendCode(request.email);
  // The account exists either way; the owner can send the code again from the staff list.
  if (codeError) return json({ status: 'added', profileId: userId, codeSent: false, error: codeError.message });
  return json({ status: 'added', profileId: userId, codeSent: true });
});
