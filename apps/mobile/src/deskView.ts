import { statusFor } from '@neofit/core';
import type { DeskMember } from './cloud/types';

/** The rules of the staff Members screens that do not need the screen: choosing a plan, searching, filtering. */

export type PlanCategoryChoice = 'Regular Plan' | 'Student/Senior Plan';
export type PeriodChoice = 'Monthly' | 'Semi-Monthly' | 'Daily';
export type TreadmillChoice = 'No Treadmill' | 'With Treadmill';

export const CATEGORY_CHOICES: Array<{ key: PlanCategoryChoice; label: string }> = [
  { key: 'Regular Plan', label: 'Regular' },
  { key: 'Student/Senior Plan', label: 'Student / Senior' },
];
export const PERIOD_CHOICES: Array<{ key: PeriodChoice; label: string }> = [
  { key: 'Monthly', label: 'Monthly' },
  { key: 'Semi-Monthly', label: 'Semi-monthly' },
  { key: 'Daily', label: 'Daily' },
];
export const TREADMILL_CHOICES: Array<{ key: TreadmillChoice; label: string }> = [
  { key: 'No Treadmill', label: 'No treadmill' },
  { key: 'With Treadmill', label: 'With treadmill' },
];

/** The plan text the whole system uses, e.g. "Regular Plan - Monthly (No Treadmill)". */
export function planTextOf(category: PlanCategoryChoice, period: PeriodChoice, treadmill: TreadmillChoice): string {
  return `${category} - ${period} (${treadmill})`;
}

/** The three choices behind a plan text. */
export function choicesOf(plan: string): { category: PlanCategoryChoice; period: PeriodChoice; treadmill: TreadmillChoice } {
  return {
    category: /student|senior/i.test(plan) ? 'Student/Senior Plan' : 'Regular Plan',
    period: /daily/i.test(plan) ? 'Daily' : /semi/i.test(plan) ? 'Semi-Monthly' : 'Monthly',
    treadmill: /with treadmill/i.test(plan) ? 'With Treadmill' : 'No Treadmill',
  };
}

export type MemberFilter = 'all' | 'Active' | 'Expiring Soon' | 'Expired';

/** The status from the dates, so it is right even if the stored copy is a day old. */
export function shownStatus(m: Pick<DeskMember, 'joinedDate' | 'expiryDate'>, today: string) {
  return statusFor(m.joinedDate, m.expiryDate, today);
}

/** Name, member number, contact or email: any part, any letter case. */
export function matchesSearch(m: DeskMember, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (q === '') return true;
  return [m.name, m.memberId, m.contact, m.email ?? ''].some((v) => v.toLowerCase().includes(q));
}

export function filterMembers(members: readonly DeskMember[], query: string, filter: MemberFilter, today: string): DeskMember[] {
  return members.filter((m) => matchesSearch(m, query) && (filter === 'all' || shownStatus(m, today) === filter));
}

/** What the invite button says for a member, or null when there is nothing to send (no email address yet). */
export function inviteAction(m: Pick<DeskMember, 'email' | 'invitedAt' | 'hasSignedIn'>): { title: string; note: string } | null {
  if (!m.email) return null;
  if (m.hasSignedIn) return null;
  return m.invitedAt ? { title: 'Resend invite', note: 'The invite was sent. Send a new sign-in code if they lost it.' } : { title: 'Send invite', note: 'Emails a sign-in code for the member app.' };
}
