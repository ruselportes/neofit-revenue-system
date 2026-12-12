import { describe, expect, it } from 'vitest';
import { LogbookEntry, Money, PlanParser, RateBook, ValidationError, addMonths, coverageFor, joinTerms, priceOf, renewTerms } from '../src';

describe('Money', () => {
  it('sums without floating point drift', () => {
    expect(Money.sum([Money.pesos(0.1), Money.pesos(0.2)]).pesos).toBe(0.3);
  });
  it('rejects negative amounts', () => {
    expect(() => Money.pesos(-1)).toThrow(ValidationError);
  });
});

describe('PlanParser and RateBook', () => {
  const rates = RateBook.neofitDefault();

  it('prices a student semi-monthly plan with treadmill', () => {
    const plan = PlanParser.parse('Student Plan - Semi-Monthly (With Treadmill)');
    expect(rates.priceOf(plan)?.pesos).toBe(400);
  });
  it('defaults unknown text to Regular Monthly No Treadmill', () => {
    expect(rates.priceOf(PlanParser.parse(''))?.pesos).toBe(700);
  });
  it('lists the distinct official amounts', () => {
    expect(rates.validAmounts()).toEqual([60, 70, 80, 90, 300, 350, 400, 450, 600, 700, 800, 900]);
  });
});

describe('LogbookEntry', () => {
  it('requires a name', () => {
    expect(() => new LogbookEntry('  ', 20)).toThrow(ValidationError);
  });
  it('is immutable: edits return a new entry', () => {
    const a = new LogbookEntry('Ian', 450);
    const b = a.withAmount(70);
    expect(a.amount?.pesos).toBe(450);
    expect(b.amount?.pesos).toBe(70);
  });
  it('totals only entries that have an amount', () => {
    const total = LogbookEntry.total([new LogbookEntry('A', 20), new LogbookEntry('B', null)]);
    expect(total.pesos).toBe(20);
  });
});

describe('Terms: what a member pays and which days it covers', () => {
  const rates = [
    { category: 'Regular Plan', type: 'No Treadmill', monthly: 700, semi: 350, daily: 70 },
    { category: 'Student/Senior Plan', type: 'With Treadmill', monthly: 800, semi: 400, daily: 80 },
  ];

  it('adds months and clamps to the month end', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-12-12', 1)).toBe('2027-01-12');
  });

  it('covers a month, half a month or a day', () => {
    expect(coverageFor('Monthly', '2026-12-12')).toEqual({ start: '2026-12-12', end: '2027-01-11' });
    expect(coverageFor('Semi-Monthly', '2026-12-12')).toEqual({ start: '2026-12-12', end: '2026-12-26' });
    expect(coverageFor('Daily', '2026-12-12')).toEqual({ start: '2026-12-12', end: '2026-12-12' });
  });

  it('prices a plan from the rates, and knows an unknown plan', () => {
    expect(priceOf(rates, 'Regular Plan - Monthly (No Treadmill)')).toBe(700);
    expect(priceOf(rates, 'Student/Senior Plan - Daily (With Treadmill)')).toBe(80);
    expect(priceOf(rates, 'Regular Plan - Monthly (With Treadmill)')).toBeUndefined();
  });

  it('renews from the day after the plan ends, or from today when it has ended', () => {
    const current = { expiryDate: '2026-12-15', joinedDate: '2026-11-16' };
    expect(renewTerms(rates, 'Regular Plan - Monthly (No Treadmill)', current, '2026-12-12')).toMatchObject({ start: '2026-12-16', end: '2027-01-15', amount: 700, status: 'Active' });
    expect(renewTerms(rates, 'Regular Plan - Daily (No Treadmill)', { expiryDate: '2026-12-01', joinedDate: '2026-11-01' }, '2026-12-12')).toMatchObject({ start: '2026-12-12', end: '2026-12-12', status: 'Expiring Soon' });
  });

  it('joins from the chosen start date; a future start is Pending', () => {
    expect(joinTerms(rates, 'Regular Plan - Monthly (No Treadmill)', '2026-12-12', '2026-12-12')).toMatchObject({ end: '2027-01-11', status: 'Active', plan: 'Regular Plan - Monthly (No Treadmill)' });
    expect(joinTerms(rates, 'Regular Plan - Monthly (No Treadmill)', '2026-12-20', '2026-12-12')?.status).toBe('Pending');
  });
});
