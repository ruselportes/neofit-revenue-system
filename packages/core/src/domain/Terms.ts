import { PlanParser, type BillingPeriod } from './Plan';
import { statusFor, type MembershipStatus } from './Membership';

/**
 * What a member pays and which days it covers: the rules the front desk (desktop and phone) follows when a member
 * joins or renews. Dates are plain YYYY-MM-DD text. The member-desk Edge Function keeps a copy of these rules
 * (supabase/functions/_shared/desk.ts); a test checks that the two agree.
 */

/** One row of the rates table. */
export interface RateRow {
  category: string;
  type: string;
  monthly: number;
  semi: number;
  daily: number;
}

export interface Coverage {
  start: string;
  end: string;
}

export interface Terms extends Coverage {
  plan: string;
  amount: number;
  status: MembershipStatus;
}

const at = (date: string) => new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))));
const text = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(date: string, days: number): string {
  const d = at(date);
  d.setUTCDate(d.getUTCDate() + days);
  return text(d);
}

/** Adds months, keeping the day when possible and clamping to the month end (Jan 31 + 1 month = Feb 28). */
export function addMonths(date: string, months: number): string {
  const d = at(date);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return text(d);
}

/** The days a payment covers: a month, half a month or one day. */
export function coverageFor(period: BillingPeriod, start: string): Coverage {
  switch (period) {
    case 'Monthly':
      return { start, end: addDays(addMonths(start, 1), -1) };
    case 'Semi-Monthly':
      return { start, end: addDays(start, 14) };
    case 'Daily':
      return { start, end: start };
  }
}

/** A renewal starts the day after the plan ends, or today when it has already ended. */
export function renewalStart(expiryDate: string | null, today: string): string {
  return expiryDate && expiryDate >= today ? addDays(expiryDate, 1) : today;
}

/** The official price of a plan, or undefined when the rates have no row for it. */
export function priceOf(rates: readonly RateRow[], planText: string): number | undefined {
  const plan = PlanParser.parse(planText);
  const row = rates.find((r) => r.category === plan.category && r.type === plan.treadmill);
  if (!row) return undefined;
  let price = row.daily;
  if (plan.period === 'Monthly') price = row.monthly;
  else if (plan.period === 'Semi-Monthly') price = row.semi;
  return price > 0 ? price : undefined;
}

/** A new member: the plan starts on `start`, paid at the official price. */
export function joinTerms(rates: readonly RateRow[], planText: string, start: string, today: string): Terms | undefined {
  const plan = PlanParser.parse(planText);
  const amount = priceOf(rates, planText);
  if (amount === undefined) return undefined;
  const { end } = coverageFor(plan.period, start);
  return { plan: plan.toString(), amount, start, end, status: statusFor(start, end, today) };
}

/** A renewal of an existing member. `joinedDate` stays what it was. */
export function renewTerms(
  rates: readonly RateRow[],
  planText: string,
  current: { expiryDate: string | null; joinedDate: string | null },
  today: string,
): Terms | undefined {
  const plan = PlanParser.parse(planText);
  const amount = priceOf(rates, planText);
  if (amount === undefined) return undefined;
  const start = renewalStart(current.expiryDate, today);
  const { end } = coverageFor(plan.period, start);
  return { plan: plan.toString(), amount, start, end, status: statusFor(current.joinedDate, end, today) };
}
