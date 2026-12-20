import { describe, expect, it, vi } from 'vitest';
import {
  type DateRange,
  type IRevenueDataSource,
  LogbookEntry,
  type LogbookRecord,
  MemberPayment,
  Money,
  NameMatcher,
  PlanParser,
  RevenueEngine,
} from '../src';

/** A small repeatable random generator, so a failing case can be run again. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** The matching rule as it was written before the speed-up: the speed-up must give exactly the same answers. */
function referenceMatches(a: string, b: string, maxRelativeDistance = 0.3): boolean {
  const norm = (n: string) => (n ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
  const x = norm(a);
  const y = norm(b);
  if (x.length === 0 || y.length === 0) return false;
  if (x === y || x.includes(y) || y.includes(x)) return true;
  const allowed = Math.max(2, Math.floor(Math.max(x.length, y.length) * maxRelativeDistance));
  return NameMatcher.levenshtein(x, y) <= allowed;
}

describe('NameMatcher speed-up keeps every answer', () => {
  const matcher = new NameMatcher();

  it('gives the same answer as the original rule on thousands of random name pairs', () => {
    const rand = rng(7);
    const letters = 'abcdeiklmnorstu  ';
    const word = (min: number, max: number) => Array.from({ length: min + Math.floor(rand() * (max - min + 1)) }, () => letters[Math.floor(rand() * letters.length)]).join('');
    let matches = 0;
    for (let i = 0; i < 6000; i += 1) {
      const a = word(0, 22);
      // half of the time make b a small edit of a, so the close cases around the limit are well covered
      const b = rand() < 0.5 ? word(0, 22) : a.slice(0, Math.max(0, a.length - Math.floor(rand() * 4))) + word(0, 3);
      const expected = referenceMatches(a, b);
      if (expected) matches += 1;
      expect(matcher.matches(a, b), JSON.stringify([a, b])).toBe(expected);
    }
    expect(matches).toBeGreaterThan(200); // the test really did cover matching pairs
  });

  it('does not work out an edit distance for names whose lengths are too far apart to match', () => {
    const spy = vi.spyOn(NameMatcher, 'levenshtein');
    expect(matcher.matches('Walk in 3-12', 'Maria Elena Santos de la Cruz')).toBe(false);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

const entry = (n: string, a: number) => new LogbookEntry(n, a);
function page(date: string, rows: Array<[string, number]>): LogbookRecord {
  const entries = rows.map(([n, a]) => entry(n, a));
  return { date, entries, entryCount: entries.length, totalAmount: LogbookEntry.total(entries) };
}

class CountingSource implements IRevenueDataSource {
  logbookCalls = 0;
  paymentCalls = 0;
  constructor(
    readonly records: LogbookRecord[],
    readonly payments: MemberPayment[],
  ) {}
  async logbookRecords(range: DateRange) {
    this.logbookCalls += 1;
    return this.records.filter((r) => r.date >= range.start && r.date <= range.end);
  }
  async memberPayments(range: DateRange) {
    this.paymentCalls += 1;
    return this.payments.filter((p) => p.date >= range.start && p.date <= range.end);
  }
}

/** Two years of random logbook pages and payments with names that sometimes match and sometimes nearly match. */
function randomData(seed: number) {
  const rand = rng(seed);
  const names = ['Rose Garcia', 'Ian Reyes', 'Jiany Cruz', 'Dimple Santos', 'Matthew Lim', 'Lorraine Tan', 'Nathalie Ong', 'Walk in'];
  const noisy = (n: string) => (rand() < 0.3 ? n.slice(0, -1) : rand() < 0.2 ? n.split(' ')[0]! : n);
  const date = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const records: LogbookRecord[] = [];
  const payments: MemberPayment[] = [];
  for (const y of [2026, 2027]) {
    for (let m = 1; m <= 12; m += 1) {
      for (let d = 1; d <= 28; d += 1) {
        if (rand() < 0.5) records.push(page(date(y, m, d), Array.from({ length: 1 + Math.floor(rand() * 6) }, () => [noisy(names[Math.floor(rand() * names.length)]!), 20 + Math.floor(rand() * 8) * 10] as [string, number])));
        const pays = Math.floor(rand() * 3);
        for (let p = 0; p < pays; p += 1) {
          payments.push(new MemberPayment(`p-${y}-${m}-${d}-${p}`, names[Math.floor(rand() * names.length)]!, Money.pesos(400 + Math.floor(rand() * 5) * 100), date(y, m, d), PlanParser.parse(rand() < 0.5 ? 'Regular Plan - Monthly' : 'Student/Senior Plan - Monthly')));
        }
      }
    }
  }
  return { records, payments };
}

describe('RevenueEngine.report (one pass for the month, the previous month and the year)', () => {
  it.each([
    [2026, 5],
    [2026, 1], // the previous month is December of the year before
    [2027, 12],
  ])('gives exactly the numbers of the separate calls for %i-%i', async (year, month) => {
    const { records, payments } = randomData(year * 100 + month);
    const separate = new RevenueEngine(new CountingSource(records, payments));
    const expectedCmp = await separate.compareWithPrevious(year, month);
    const expectedYear = await separate.year(year);

    const report = await new RevenueEngine(new CountingSource(records, payments)).report(year, month);

    expect(report.yearTotal.pesos).toBe(expectedYear.pesos);
    expect(report.comparison.changePesos).toBe(expectedCmp.changePesos);
    expect(report.comparison.changePercent).toBe(expectedCmp.changePercent);
    for (const which of ['current', 'previous'] as const) {
      const got = report.comparison[which];
      const want = expectedCmp[which];
      expect(got.total.pesos).toBe(want.total.pesos);
      expect(got.days.map((d) => [d.date, d.logbook.pesos, d.logbookCount, d.payments.pesos, d.paymentCount])).toEqual(
        want.days.map((d) => [d.date, d.logbook.pesos, d.logbookCount, d.payments.pesos, d.paymentCount]),
      );
      expect([...got.byCategory].map(([k, v]) => [k, v.pesos])).toEqual([...want.byCategory].map(([k, v]) => [k, v.pesos]));
    }
  });

  it('asks the data source once for the logbook and once for the payments, not 14 times each', async () => {
    const { records, payments } = randomData(3);
    const source = new CountingSource(records, payments);
    await new RevenueEngine(source).report(2026, 5);
    expect(source.logbookCalls).toBe(1);
    expect(source.paymentCalls).toBe(1);
  });
});

describe('RevenueEngine remembers months whose data did not change', () => {
  const matchCalls = async (work: () => Promise<unknown>) => {
    const spy = vi.spyOn(NameMatcher.prototype, 'matchesNormalized');
    try {
      await work();
      return spy.mock.calls.length;
    } finally {
      spy.mockRestore();
    }
  };

  it('does no name matching the second time it is asked for the same report, and gives the same numbers', async () => {
    const { records, payments } = randomData(5);
    const engine = new RevenueEngine(new CountingSource(records, payments));
    const first = await engine.report(2026, 5);
    let second!: Awaited<ReturnType<RevenueEngine['report']>>;
    const calls = await matchCalls(async () => {
      second = await engine.report(2026, 5);
    });
    expect(calls).toBe(0);
    expect(second.yearTotal.pesos).toBe(first.yearTotal.pesos);
    expect(second.comparison.current.total.pesos).toBe(first.comparison.current.total.pesos);
    expect(second.comparison.previous.total.pesos).toBe(first.comparison.previous.total.pesos);
  });

  it('works out only the month that changed, and the new figure is right', async () => {
    const { records, payments } = randomData(6);
    const source = new CountingSource(records, [...payments]);
    const engine = new RevenueEngine(source);
    await engine.report(2026, 5);

    source.payments.push(new MemberPayment('late', 'Brand New Person', Money.pesos(700), '2026-05-20', PlanParser.parse('Regular Plan - Monthly')));
    let after!: Awaited<ReturnType<RevenueEngine['report']>>;
    const callsAfterChange = await matchCalls(async () => {
      after = await engine.report(2026, 5);
    });

    let fresh!: Awaited<ReturnType<RevenueEngine['report']>>;
    const callsFull = await matchCalls(async () => {
      fresh = await new RevenueEngine(new CountingSource(records, source.payments)).report(2026, 5);
    });
    expect(after.yearTotal.pesos).toBe(fresh.yearTotal.pesos);
    expect(after.comparison.current.total.pesos).toBe(fresh.comparison.current.total.pesos);
    expect(after.comparison.current.paymentsTotal.pesos).toBe(fresh.comparison.current.paymentsTotal.pesos);
    expect(callsAfterChange).toBeGreaterThan(0); // May was worked out again
    expect(callsAfterChange).toBeLessThan(callsFull / 4); // but not the other months
  });

  it('notices a changed logbook entry name, because matching depends on it', async () => {
    const source = new CountingSource([page('2026-05-10', [['Rose', 100]])], [new MemberPayment('p', 'Rose Garcia', Money.pesos(700), '2026-05-10', PlanParser.parse('Regular Plan - Monthly'))]);
    const engine = new RevenueEngine(source);
    expect((await engine.report(2026, 5)).comparison.current.total.pesos).toBe(100); // the payment is already in the logbook
    source.records[0] = page('2026-05-10', [['Ian', 100]]); // the page was corrected: it is not Rose after all
    expect((await engine.report(2026, 5)).comparison.current.total.pesos).toBe(800);
  });
});

describe('NameMatcher.distanceAtMost', () => {
  it('agrees with the plain edit distance on thousands of random pairs and limits', () => {
    const rand = rng(11);
    const alphabet = 'abcde ';
    const text = (len: number) => Array.from({ length: len }, () => alphabet[Math.floor(rand() * alphabet.length)]).join('');
    for (let i = 0; i < 8000; i += 1) {
      const a = text(Math.floor(rand() * 20));
      const b = rand() < 0.5 ? text(Math.floor(rand() * 20)) : a.slice(1) + text(Math.floor(rand() * 3));
      const max = Math.floor(rand() * 6);
      expect(NameMatcher.distanceAtMost(a, b, max), JSON.stringify([a, b, max])).toBe(NameMatcher.levenshtein(a, b) <= max);
    }
  });

  it('still answers for very long text', () => {
    const long = 'x'.repeat(400);
    expect(NameMatcher.distanceAtMost(long, `${long}y`, 1)).toBe(true);
    expect(NameMatcher.distanceAtMost(long, `${long}yy`, 1)).toBe(false);
  });
});
