import { NameMatcher } from './NameMatcher';
import type { UploadTotal } from './OwnerStats';

/** A payment recorded at the front desk. `date` is the gym's calendar day (YYYY-MM-DD). */
export interface DeskPayment {
  date: string;
  amount: number;
  memberName: string;
}

/** The gym's calendar day for a moment: the Philippines are UTC+8 all year. */
export function manilaDay(moment: string | Date): string {
  const at = typeof moment === 'string' ? new Date(moment) : moment;
  return new Date(at.getTime() + 8 * 3_600_000).toISOString().slice(0, 10);
}

/**
 * The desk payments that add to revenue, as one total per day, so the owner's phone shows what the desktop shows.
 * The same rule as RevenueEngine: a payment counts unless a logbook entry that day has the member's name, because that
 * entry already counted it. `logbookNames` maps a date to the names written in the logbook on that date.
 */
export function deskPaymentTotals(
  payments: readonly DeskPayment[],
  logbookNames: ReadonlyMap<string, readonly string[]>,
  names: NameMatcher = new NameMatcher(),
): UploadTotal[] {
  const perDay = new Map<string, number>();
  for (const payment of payments) {
    const written = logbookNames.get(payment.date) ?? [];
    if (written.some((n) => names.matches(n, payment.memberName))) continue;
    perDay.set(payment.date, Math.round(((perDay.get(payment.date) ?? 0) + payment.amount) * 100) / 100);
  }
  return [...perDay].map(([date, total]) => ({ date, total, entries: 0 })).sort((a, b) => a.date.localeCompare(b.date));
}
