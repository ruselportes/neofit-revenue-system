import { Money, type MemberPayment } from '../domain';
import { DailyBreakdown, MonthlyRevenue, type RevenueComparison } from './DailyBreakdown';
import { NameMatcher } from './NameMatcher';
import type { DateRange, IRevenueDataSource, LogbookRecord } from './ports';

export const LOGBOOK_CATEGORY = 'Logbook';

/** What the Revenue screen shows besides the days: the month with the one before it, and the whole year. */
export interface RevenueSummary {
  comparison: RevenueComparison;
  yearTotal: Money;
}

/**
 * Computes revenue from the two sources and counts each payment once (Table 24.0):
 * - Logbook pages: the whole total counts, on the page's date. The logbook is the primary record.
 * - Member payments: counted on their date, unless a logbook entry on that date has the member's name.
 */
export class RevenueEngine {
  constructor(
    private readonly source: IRevenueDataSource,
    private readonly names: NameMatcher = new NameMatcher(),
  ) {}

  async month(year: number, month: number): Promise<MonthlyRevenue> {
    const dates = RevenueEngine.datesOf(year, month);
    const range: DateRange = { start: dates[0]!, end: dates[dates.length - 1]! };
    const [records, payments] = await Promise.all([
      this.source.logbookRecords(range),
      this.source.memberPayments(range),
    ]);
    return this.compute(year, month, records, payments);
  }

  /** The year's revenue: the twelve months added up the same way. */
  async year(year: number): Promise<Money> {
    const months = await Promise.all(Array.from({ length: 12 }, (_, i) => this.month(year, i + 1)));
    return Money.sum(months.map((m) => m.total));
  }

  async compareWithPrevious(year: number, month: number): Promise<RevenueComparison> {
    const [py, pm] = month === 1 ? [year - 1, 12] : [year, month - 1];
    const [current, previous] = await Promise.all([this.month(year, month), this.month(py, pm)]);
    return RevenueEngine.compare(current, previous);
  }

  /**
   * The month, the month before it and the year's total in one pass. The same numbers as `compareWithPrevious` plus `year`,
   * but the data is asked for once (one logbook query, one payments query) and each month is worked out once, instead of
   * fourteen times each. The Revenue screen uses this.
   */
  async report(year: number, month: number): Promise<RevenueSummary> {
    const [py, pm] = month === 1 ? [year - 1, 12] : [year, month - 1];
    const range: DateRange = { start: py < year ? `${py}-12-01` : `${year}-01-01`, end: `${year}-12-31` };
    const [records, payments] = await Promise.all([
      this.source.logbookRecords(range),
      this.source.memberPayments(range),
    ]);
    const recordsOf = RevenueEngine.groupByMonth(records);
    const paymentsOf = RevenueEngine.groupByMonth(payments);
    const work = (y: number, m: number) => {
      const key = `${y}-${String(m).padStart(2, '0')}`;
      return this.compute(y, m, recordsOf.get(key) ?? [], paymentsOf.get(key) ?? []);
    };

    const months = Array.from({ length: 12 }, (_, i) => work(year, i + 1));
    const current = months[month - 1]!;
    const previous = py === year ? months[pm - 1]! : work(py, pm);
    return { comparison: RevenueEngine.compare(current, previous), yearTotal: Money.sum(months.map((m) => m.total)) };
  }

  /**
   * One month's figures. Matching payments against logbook names is the slow part, and a past month does not change,
   * so the result is remembered together with a text of everything it was worked out from. If that text is the same
   * next time, the remembered figures are exactly what a new calculation would give; if anything differs (a payment
   * added, a page corrected, a name changed) the month is worked out again.
   */
  private compute(year: number, month: number, records: readonly LogbookRecord[], payments: readonly MemberPayment[]): MonthlyRevenue {
    const key = `${year}-${month}`;
    const inputs = RevenueEngine.inputsOf(records, payments);
    const known = this.remembered.get(key);
    if (known && known.inputs === inputs) return known.value;
    const value = this.work(year, month, records, payments);
    this.remembered.set(key, { inputs, value });
    return value;
  }

  private readonly remembered = new Map<string, { inputs: string; value: MonthlyRevenue }>();

  /** Everything a month's figures depend on, as one text. Written as JSON so two different inputs can never give the same text. */
  private static inputsOf(records: readonly LogbookRecord[], payments: readonly MemberPayment[]): string {
    const parts: string[] = [];
    for (const r of records) parts.push(JSON.stringify(['L', r.date, r.totalAmount.pesos, r.entryCount, r.entries.map((e) => e.name)]));
    for (const p of payments) parts.push(JSON.stringify(['P', p.id, p.memberName, p.amount.pesos, p.date, p.plan.category]));
    return parts.join('\n');
  }

  /** One month's figures from the logbook pages and payments given (data outside the month is ignored). */
  private work(year: number, month: number, records: readonly LogbookRecord[], payments: readonly MemberPayment[]): MonthlyRevenue {
    const dates = RevenueEngine.datesOf(year, month);
    const days = new Map(
      dates.map((date) => [date, { logbook: Money.ZERO, logbookCount: 0, payments: Money.ZERO, paymentCount: 0 }]),
    );
    const byCategory = new Map<string, Money>();
    const add = (category: string, amount: Money) =>
      byCategory.set(category, (byCategory.get(category) ?? Money.ZERO).add(amount));
    // Names are cleaned up once here, not again for every comparison (that was most of the time spent).
    const logbookNames = new Map<string, string[]>();

    for (const record of records) {
      const day = days.get(record.date);
      if (!day) continue;
      day.logbook = day.logbook.add(record.totalAmount);
      day.logbookCount += record.entryCount;
      if (record.totalAmount.pesos > 0) add(LOGBOOK_CATEGORY, record.totalAmount);
      const list = logbookNames.get(record.date) ?? [];
      for (const e of record.entries) list.push(NameMatcher.normalize(e.name));
      logbookNames.set(record.date, list);
    }

    for (const payment of payments) {
      const day = days.get(payment.date);
      if (!day) continue;
      const name = NameMatcher.normalize(payment.memberName);
      const alreadyInLogbook = (logbookNames.get(payment.date) ?? []).some((n) => this.names.matchesNormalized(n, name));
      if (alreadyInLogbook) continue;
      day.payments = day.payments.add(payment.amount);
      day.paymentCount += 1;
      add(payment.plan.category, payment.amount);
    }

    return new MonthlyRevenue(
      year,
      month,
      dates.map((date) => {
        const d = days.get(date)!;
        return new DailyBreakdown(date, d.logbook, d.logbookCount, d.payments, d.paymentCount);
      }),
      byCategory,
    );
  }

  private static compare(current: MonthlyRevenue, previous: MonthlyRevenue): RevenueComparison {
    const changePesos = current.total.pesos - previous.total.pesos;
    const changePercent = previous.total.pesos === 0 ? null : (changePesos / previous.total.pesos) * 100;
    return { current, previous, changePesos, changePercent };
  }

  /** Groups items that have a YYYY-MM-DD `date` by their YYYY-MM. */
  private static groupByMonth<T extends { readonly date: string }>(items: readonly T[]): Map<string, T[]> {
    const groups = new Map<string, T[]>();
    for (const item of items) {
      const key = item.date.slice(0, 7);
      const list = groups.get(key);
      if (list) list.push(item);
      else groups.set(key, [item]);
    }
    return groups;
  }

  /** Every date of the month as YYYY-MM-DD. */
  static datesOf(year: number, month: number): string[] {
    const count = new Date(year, month, 0).getDate();
    const mm = String(month).padStart(2, '0');
    return Array.from({ length: count }, (_, i) => `${year}-${mm}-${String(i + 1).padStart(2, '0')}`);
  }
}
