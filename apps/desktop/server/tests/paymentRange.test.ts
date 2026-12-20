import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PAYMENTS_IN_RANGE_SQL, PaymentRepository } from '../src/repositories/PaymentRepository';
import { TestServer } from './helpers';

/** The revenue report asks for the payments of a date range on every request, so this query must use the index and stay exact. */
describe('PaymentRepository.inRange', () => {
  let api: TestServer;
  let repo: PaymentRepository;
  let memberId: number;

  beforeAll(async () => {
    api = await TestServer.start();
    const token = await api.login();
    const created = await api.request('POST', '/api/members', { name: 'Rose Garcia', contact: '09171234567', email: 'range@example.com', plan: 'Regular Plan - Monthly (No Treadmill)' }, token);
    memberId = created.body.member.id;
    repo = new PaymentRepository(api.container.database);
    const insert = api.container.database.connection.prepare(
      'INSERT INTO member_payments (id, member_id, receipt_no, amount, plan, period_start, period_end, paid_at) VALUES (?, ?, ?, 100, ?, NULL, NULL, ?)',
    );
    // different ways a date and time can be written, around the edges of May 2026
    const rows: Array<[string, string]> = [
      ['before-1', '2026-04-30 23:59:59'],
      ['first-1', '2026-05-01 00:00:00'],
      ['first-2', '2026-05-01'],
      ['middle-iso', '2026-05-15T10:30:00.000Z'],
      ['last-1', '2026-05-31 23:59:59'],
      ['last-iso', '2026-05-31T23:59:59.999Z'],
      ['after-1', '2026-06-01 00:00:00'],
      ['after-iso', '2026-06-01T00:00:00Z'],
    ];
    rows.forEach(([id, paidAt], i) => insert.run(id, memberId, `T-${i}`, 'Regular Plan - Monthly (No Treadmill)', paidAt));
  });
  afterAll(() => api.stop());

  const ids = (start: string, end: string) =>
    repo
      .inRange(start, end)
      .map((p) => p.id)
      .filter((id) => !/^[0-9a-f-]{36}$/.test(id)) // leave out the payment the member's creation made
      .sort();

  it('includes every payment of the first and last day, in any date format, and nothing outside', () => {
    expect(ids('2026-05-01', '2026-05-31')).toEqual(['first-1', 'first-2', 'last-1', 'last-iso', 'middle-iso']);
  });

  it('works for a single day', () => {
    expect(ids('2026-05-31', '2026-05-31')).toEqual(['last-1', 'last-iso']);
    expect(ids('2026-06-01', '2026-06-01')).toEqual(['after-1', 'after-iso']);
  });

  it('works for a range over the end of a month and of a year', () => {
    expect(ids('2026-04-30', '2026-05-01')).toEqual(['before-1', 'first-1', 'first-2']);
    expect(repo.inRange('2025-12-31', '2026-01-01')).toHaveLength(0);
  });

  it('returns the payments in time order', () => {
    const times = repo.inRange('2026-04-01', '2026-06-30').map((p) => p.paidAt);
    expect(times).toEqual([...times].sort());
  });

  it('uses the index on the payment time instead of reading every payment', () => {
    const plan = api.container.database.connection
      .prepare(`EXPLAIN QUERY PLAN ${PAYMENTS_IN_RANGE_SQL}`)
      .all('2026-05-01', '2026-06-01')
      .map((r) => (r as { detail: string }).detail)
      .join(' | ');
    expect(plan).toMatch(/idx_payments_paid_at/);
  });
});
