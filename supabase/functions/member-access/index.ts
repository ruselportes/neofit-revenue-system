// Edge Function: member-access. Called by the desktop with the owner's session.
//   (invite: staff and the owner. remove: the owner only.)
//   invite: creates the member's sign-in account already confirmed and emails a sign-in code. If the member already
//           has an account, it is kept and a new code is sent to its email address. Records user_id and invited_at.
//           Only the owner can give a new address, together with the one it replaces: if the address changed in the
//           meantime (the member changed it in the app), nothing is overwritten.
//   remove: deletes the member's cloud copy, sign-in account and profile photos.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { emailChangeConflict, inviteAddress, isAlreadyRegistered, mayManageMembers, parseAccessRequest } from '../_shared/access.ts';
import { mayUseDesk } from '../_shared/desk.ts';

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

  // Who is calling? Ask Auth, then read the profile with the service role.
  const caller = createClient(url, anonKey, { auth: { persistSession: false } });
  const { data: userData, error: userError } = await caller.auth.getUser(token);
  if (userError || !userData.user) return json({ error: 'Invalid or expired session.' }, 401);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data: profile } = await admin.from('profiles').select('role, is_active').eq('id', userData.user.id).maybeSingle();
  if (!mayUseDesk(profile)) return json({ error: 'Sign in as staff or the owner.' }, 403);

  const parsed = parseAccessRequest(await req.json().catch(() => null));
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  const { action, accountId } = parsed.value;
  if (action === 'remove' && !mayManageMembers(profile)) return json({ error: 'Only the owner can remove a member.' }, 403);

  const { data: account, error: accountError } = await admin
    .from('member_accounts')
    .select('id, email, user_id')
    .eq('id', accountId)
    .maybeSingle();
  if (accountError) return json({ error: accountError.message }, 500);
  if (!account) return json({ error: 'Member account not found. Publish the member first.' }, 404);

  if (action === 'remove') {
    if (account.user_id) {
      // Profile photos live in a folder named after the sign-in account; delete them with it. A failure here only
      // leaves unused files, so it does not stop the removal.
      const folder = await admin.storage.from('avatars').list(account.user_id, { limit: 100 });
      const files = (folder.data ?? []).map((f) => `${account.user_id}/${f.name}`);
      if (files.length > 0) await admin.storage.from('avatars').remove(files);
      const { error } = await admin.auth.admin.deleteUser(account.user_id);
      if (error && !/not found/i.test(error.message)) return json({ error: error.message }, 500);
    }
    const { error } = await admin.from('member_accounts').delete().eq('id', accountId);
    if (error) return json({ error: error.message }, 500);
    return json({ status: 'removed' });
  }

  // invite: make the sign-in account already confirmed (so there is no link to click), then email the sign-in code.
  // MEMBER_APP_URL only matters while the email template still holds a link; with a code-only template it is not used.
  const redirectTo = Deno.env.get('MEMBER_APP_URL') ?? undefined;
  let userId: string | null = account.user_id;
  let status: 'invited' | 'resent' = 'invited';

  // The sign-in decides the address when there is one. If it cannot be read, nothing is sent: guessing from the record
  // could move the sign-in.
  let signInEmail: string | null = null;
  if (userId) {
    const signin = await admin.auth.admin.getUserById(userId);
    if (signin.error && !(signin.error.status === 404 || /not found/i.test(signin.error.message))) {
      return json({ error: signin.error.message }, 500);
    }
    signInEmail = signin.data.user?.email ?? null;
  }

  const wanted = parsed.value.action === 'invite' ? parsed.value : undefined;
  const changing = wanted?.email !== undefined && wanted.email !== (signInEmail ?? account.email ?? '').toLowerCase();
  if (changing) {
    if (!mayManageMembers(profile)) return json({ error: "Only the member or the owner can change a member's email address." }, 403);
    const conflict = emailChangeConflict(signInEmail ?? account.email, wanted!.email!, wanted!.replaces!);
    if (conflict) return json({ error: conflict }, 409);
    const pattern = wanted!.email!.replace(/[\\%_]/g, (c) => `\\${c}`);
    const taken = await admin.from('member_accounts').select('id').ilike('email', pattern).neq('id', accountId).limit(1);
    if (taken.error) return json({ error: taken.error.message }, 500);
    if ((taken.data ?? []).length > 0) return json({ error: 'That email address already belongs to another member. Use a different one.' }, 409);
  }
  const { address, writeRecord } = inviteAddress({ signIn: signInEmail, record: account.email, requested: wanted?.email, isOwner: mayManageMembers(profile) });
  if (!address) return json({ error: "Add the member's email address first." }, 400);

  if (account.user_id) {
    // Never a second account. This also moves the account to a changed email address (the password stays), and confirms
    // an account that an older invite left unconfirmed, so a code can sign it in.
    const { error } = await admin.auth.admin.updateUserById(account.user_id, { email: address, email_confirm: true });
    if (!error) status = 'resent';
    else if (isAlreadyRegistered(error)) return json({ error: 'That email address already belongs to another account. Use a different one.' }, 409);
    else if (error.status === 404 || /not found/i.test(error.message)) userId = null; // the account was deleted: make a new one
    else return json({ error: error.message }, 500);
  }

  // The record follows the sign-in (the database does this too); without a sign-in yet, it is written here.
  if (writeRecord) {
    const { error } = await admin.from('member_accounts').update({ email: address }).eq('id', accountId);
    if (error) {
      if (error.code === '23505') return json({ error: 'That email address already belongs to another member. Use a different one.' }, 409);
      return json({ error: error.message }, 500);
    }
  }

  if (!userId) {
    const created = await admin.auth.admin.createUser({
      email: address,
      email_confirm: true,
      user_metadata: { kind: 'member' },
    });
    if (created.error) {
      if (!isAlreadyRegistered(created.error)) return json({ error: created.error.message }, 500);
      status = 'resent';
    } else {
      userId = created.data.user?.id ?? null;
    }
  }

  const { error: codeError } = await caller.auth.signInWithOtp({
    email: address,
    options: { shouldCreateUser: false, emailRedirectTo: redirectTo },
  });
  if (codeError) return json({ error: codeError.message }, 500);

  const invitedAt = new Date().toISOString();
  // Keep the stored user_id when the account already existed and its id is not known here.
  const { error: updateError } = await admin
    .from('member_accounts')
    .update(userId ? { user_id: userId, invited_at: invitedAt } : { invited_at: invitedAt })
    .eq('id', accountId);
  if (updateError) return json({ error: updateError.message }, 500);

  return json({ status, userId, invitedAt });
});
