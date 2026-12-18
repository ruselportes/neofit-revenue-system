// Pure rules of the member-desk function: staff add a member or renew one. No Deno APIs, so it can be tested.
// The pricing and date rules below are a copy of packages/core/src/domain/Terms.ts and Membership.ts; the test in
// supabase/tests/functions.test.ts checks that the two agree, so change them together.

export type DeskAction =
  | { action: 'add'; name: string; contact: string; email: string; plan: string; startDate: string | null }
  | { action: 'renew'; accountId: string; plan: string | null }
  | { action: 'setEmail'; accountId: string; email: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const CONTACT = /^[+(]?[0-9][0-9 ()-]*$/;

/** The same rule as the desktop and the database: 7 to 15 digits, or empty. */
export function contactProblem(contact: string): string | null {
  if (contact === '') return null;
  const digits = contact.replace(/[^0-9]/g, '').length;
  if (!CONTACT.test(contact) || digits < 7 || digits > 15) return 'Enter a valid mobile number, 7 to 15 digits.';
  return null;
}

/** Checks the request body; returns the action or a message for the caller. */
export function parseDeskRequest(body: unknown): { ok: true; value: DeskAction } | { ok: false; error: string } {
  if (body === null || typeof body !== 'object') return { ok: false, error: 'Request body must be a JSON object.' };
  const b = body as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

  if (b.action === 'add') {
    const name = str(b.name).replace(/\s+/g, ' ');
    if (name.length < 2) return { ok: false, error: 'Enter the member’s full name (at least 2 characters).' };
    if (name.length > 100) return { ok: false, error: 'The name is too long.' };
    const contact = str(b.contact);
    const problem = contactProblem(contact);
    if (problem) return { ok: false, error: problem };
    const email = str(b.email).toLowerCase();
    if (email !== '' && !EMAIL.test(email)) return { ok: false, error: 'Enter a valid email address, or leave it empty.' };
    const plan = str(b.plan);
    if (plan === '' || plan.length > 60) return { ok: false, error: 'Choose a plan.' };
    const startDate = b.startDate === undefined || b.startDate === null || b.startDate === '' ? null : str(b.startDate);
    if (startDate !== null && !isDate(startDate)) return { ok: false, error: 'The start date must look like 2026-12-31.' };
    return { ok: true, value: { action: 'add', name, contact, email, plan, startDate } };
  }

  if (b.action === 'renew') {
    if (typeof b.accountId !== 'string' || !UUID.test(b.accountId)) return { ok: false, error: 'accountId must be a UUID.' };
    const plan = str(b.plan);
    if (plan.length > 60) return { ok: false, error: 'Choose a plan.' };
    return { ok: true, value: { action: 'renew', accountId: b.accountId, plan: plan === '' ? null : plan } };
  }

  if (b.action === 'setEmail') {
    if (typeof b.accountId !== 'string' || !UUID.test(b.accountId)) return { ok: false, error: 'accountId must be a UUID.' };
    const email = str(b.email).toLowerCase();
    if (!EMAIL.test(email)) return { ok: false, error: 'Enter a valid email address.' };
    return { ok: true, value: { action: 'setEmail', accountId: b.accountId, email } };
  }

  return { ok: false, error: 'action must be "add", "renew" or "setEmail".' };
}

/** Any active staff member or owner may add and renew; only the owner removes. */
export function mayUseDesk(profile: { role: string; is_active: boolean } | null): boolean {
  return profile !== null && profile.is_active === true && (profile.role === 'owner' || profile.role === 'staff');
}

/** A start date more than a month away from today is almost always a typing mistake. */
export function startDateProblem(start: string, today: string): string | null {
  const days = daysBetween(today, start);
  if (days < -31 || days > 31) return 'The start date must be within a month of today.';
  return null;
}

function isDate(d: string): boolean {
  if (!DATE.test(d)) return false;
  const t = at(d);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
}

// --- a copy of the core rules --------------------------------------------------------------------------------------

export type Status = 'Active' | 'Expiring Soon' | 'Expired' | 'Pending';
export interface RateRow { category: string; type: string; monthly: number; semi: number; daily: number }
export interface Terms { plan: string; amount: number; start: string; end: string; status: Status }
type Period = 'Monthly' | 'Semi-Monthly' | 'Daily';

const at = (date: string) => new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))));
const text = (d: Date) => d.toISOString().slice(0, 10);

export function daysBetween(from: string, to: string): number {
  return Math.round((at(to).getTime() - at(from).getTime()) / 86_400_000);
}

export function addDays(date: string, days: number): string {
  const d = at(date);
  d.setUTCDate(d.getUTCDate() + days);
  return text(d);
}

export function addMonths(date: string, months: number): string {
  const d = at(date);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return text(d);
}

export function parsePlan(t: string): { category: string; period: Period; treadmill: string; text: string } {
  const category = /student|senior/i.test(t) ? 'Student/Senior Plan' : 'Regular Plan';
  const period: Period = /daily/i.test(t) ? 'Daily' : /semi/i.test(t) ? 'Semi-Monthly' : 'Monthly';
  const treadmill = /with treadmill/i.test(t) ? 'With Treadmill' : 'No Treadmill';
  return { category, period, treadmill, text: `${category} - ${period} (${treadmill})` };
}

export function coverageFor(period: Period, start: string): { start: string; end: string } {
  if (period === 'Monthly') return { start, end: addDays(addMonths(start, 1), -1) };
  if (period === 'Semi-Monthly') return { start, end: addDays(start, 14) };
  return { start, end: start };
}

export function statusFor(joined: string | null, expiry: string | null, today: string): Status {
  if (joined && joined > today) return 'Pending';
  if (expiry && expiry < today) return 'Expired';
  if (expiry && daysBetween(today, expiry) <= 7) return 'Expiring Soon';
  return 'Active';
}

export function priceOf(rates: readonly RateRow[], planText: string): number | undefined {
  const plan = parsePlan(planText);
  const row = rates.find((r) => r.category === plan.category && r.type === plan.treadmill);
  if (!row) return undefined;
  let price = row.daily;
  if (plan.period === 'Monthly') price = row.monthly;
  else if (plan.period === 'Semi-Monthly') price = row.semi;
  return price > 0 ? price : undefined;
}

export function joinTerms(rates: readonly RateRow[], planText: string, start: string, today: string): Terms | undefined {
  const plan = parsePlan(planText);
  const amount = priceOf(rates, planText);
  if (amount === undefined) return undefined;
  const { end } = coverageFor(plan.period, start);
  return { plan: plan.text, amount, start, end, status: statusFor(start, end, today) };
}

export function renewTerms(
  rates: readonly RateRow[],
  planText: string,
  current: { expiryDate: string | null; joinedDate: string | null },
  today: string,
): Terms | undefined {
  const plan = parsePlan(planText);
  const amount = priceOf(rates, planText);
  if (amount === undefined) return undefined;
  const start = current.expiryDate && current.expiryDate >= today ? addDays(current.expiryDate, 1) : today;
  const { end } = coverageFor(plan.period, start);
  return { plan: plan.text, amount, start, end, status: statusFor(current.joinedDate, end, today) };
}
