// Edge Function: member-desk. Called from the phone by staff and by the owner, with their own session.
//   add:   saves a new member and the first payment together. The price comes from the rates table, never from the
//          caller. The member number (M-007) and the receipt number (2026-1212-S01) are handed out in the database under
//          a lock, so two phones can never get the same one. The caller then asks member-access to invite the member.
//   setEmail: gives a member without an email address one (so the member can be invited later). It never replaces
//          an address: only the member (in the app) or the owner (on the desktop) may change one.
//   renew: records a payment for an existing member and moves the plan end date. Same price rule.
// The desktop copies both down within a few minutes. Staff cannot write these tables themselves.
import { createClient } from 'npm:@supabase/supabase-js@2';
import {
  joinTerms,
  mayUseDesk,
  parseDeskRequest,
  renewTerms,
  startDateProblem,
  type RateRow,
} from '../_shared/desk.ts';
import { manilaToday } from '../_shared/reminders.ts';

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
  if (!mayUseDesk(me)) return json({ error: 'Only staff and the owner can add or renew members.' }, 403);

  const parsed = parseDeskRequest(await req.json().catch(() => null));
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  const request = parsed.value;

  const now = new Date();
  const today = manilaToday(now);

  const ratesResult = await admin.from('rates').select('category, type, monthly, semi, daily');
  if (ratesResult.error) return json({ error: ratesResult.error.message }, 500);
  const rates: RateRow[] = (ratesResult.data ?? []).map((r) => ({
    category: String(r.category),
    type: String(r.type),
    monthly: Number(r.monthly),
    semi: Number(r.semi),
    daily: Number(r.daily),
  }));

  const fail = (error: { code?: string; message: string }) => {
    if (error.code === '23505' && /email/i.test(error.message)) {
      return json({ error: 'That email address already belongs to another member. Use a different one.' }, 409);
    }
    if (error.code === '40001') return json({ error: error.message }, 409);
    if (error.code === 'P0002') return json({ error: error.message }, 404);
    return json({ error: error.message }, 500);
  };

  // A sign-in already exists for a staff or owner address: a member could not use it.
  const staffEmailTaken = async (email: string): Promise<Response | null> => {
    const pattern = email.replace(/[\\%_]/g, (c) => `\\${c}`);
    const taken = await admin.from('profiles').select('id').ilike('email', pattern).limit(1);
    if (taken.error) return json({ error: taken.error.message }, 500);
    if ((taken.data ?? []).length > 0) return json({ error: 'That email address belongs to a staff or owner account. Use a different one.' }, 409);
    return null;
  };

  if (request.action === 'setEmail') {
    const clash = await staffEmailTaken(request.email);
    if (clash) return clash;
    const { data, error } = await admin
      .from('member_accounts')
      .update({ email: request.email, desk_applied_at: null, updated_at: now.toISOString() })
      .eq('id', request.accountId)
      .is('email', null)
      .is('user_id', null)
      .select('id, member_id, name, email')
      .maybeSingle();
    if (error) return fail(error);
    if (!data) return json({ error: 'This member already has an email address. Only the member or the owner can change it.' }, 409);
    return json({ account: data });
  }

  if (request.action === 'add') {
    if (request.email !== '') {
      const clash = await staffEmailTaken(request.email);
      if (clash) return clash;
    }

    const start = request.startDate ?? today;
    const dateProblem = startDateProblem(start, today);
    if (dateProblem) return json({ error: dateProblem }, 400);
    const terms = joinTerms(rates, request.plan, start, today);
    if (!terms) return json({ error: 'There is no rate for that plan. Ask the owner to check the rates.' }, 422);

    const { data, error } = await admin.rpc('desk_add_member', {
      p: {
        name: request.name,
        email: request.email,
        contact: request.contact,
        plan: terms.plan,
        status: terms.status,
        joined_date: terms.start,
        period_start: terms.start,
        period_end: terms.end,
        amount: terms.amount,
        paid_at: now.toISOString(),
        by: userData.user.id,
      },
    });
    if (error) return fail(error);
    return json({ ...data, terms });
  }

  // renew
  const { data: account, error: accountError } = await admin
    .from('member_accounts')
    .select('id, plan, expiry_date, joined_date')
    .eq('id', request.accountId)
    .maybeSingle();
  if (accountError) return json({ error: accountError.message }, 500);
  if (!account) return json({ error: 'Member not found.' }, 404);

  const terms = renewTerms(
    rates,
    request.plan ?? String(account.plan),
    { expiryDate: account.expiry_date ?? null, joinedDate: account.joined_date ?? null },
    today,
  );
  if (!terms) return json({ error: 'There is no rate for that plan. Ask the owner to check the rates.' }, 422);

  const { data, error } = await admin.rpc('desk_renew_member', {
    p: {
      account_id: account.id,
      expected_expiry: account.expiry_date ?? '',
      plan: terms.plan,
      status: terms.status,
      period_start: terms.start,
      period_end: terms.end,
      amount: terms.amount,
      paid_at: now.toISOString(),
      by: userData.user.id,
    },
  });
  if (error) return fail(error);
  return json({ ...data, terms });
});
