import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { formatDateTime } from '../src/util/dates';
import { FakeCloud } from './fakeCloud';
import { TestServer } from './helpers';

const PLAN = 'Regular Plan - Monthly (No Treadmill)';
const member = (over: object = {}) => ({ name: 'Rose Garcia', contact: '09171234567', email: 'rose@example.com', plan: PLAN, ...over });

describe('members and renewals that staff enter on the phone', () => {
  let cloud: FakeCloud;
  let api: TestServer;
  let token: string;

  beforeEach(async () => {
    cloud = new FakeCloud();
    api = await TestServer.start({ cloud });
    token = await api.login();
  });
  afterEach(() => api.stop());

  const pull = () => api.container.staffEntries!.pull();
  const members = async () => (await api.request('GET', '/api/members', undefined, token)).body as Array<Record<string, any>>;
  const paymentsOf = async (id: number) => (await api.request('GET', `/api/members/${id}/payments`, undefined, token)).body as Array<Record<string, any>>;
  const settle = async () => {
    for (let i = 0; i < 100; i++) {
      const left = api.container.database.connection.prepare('SELECT COUNT(*) AS n FROM sync_outbox').get() as { n: number };
      if (left.n === 0) return;
      await new Promise((r) => setTimeout(r, 10));
    }
  };

  it('copies a new member and the first payment down, keeping the number and receipt from the cloud', async () => {
    const { accountId, paymentId } = cloud.staffAddsMember({ name: 'Walk In', plan: PLAN, start: '2026-11-04', end: '2026-12-03', amount: 700, contact: '0917 111 2222' });
    const number = cloud.accounts.get(accountId)!.memberId;
    await pull();

    const [m] = await members();
    expect(m).toMatchObject({ memberId: number, name: 'Walk In', contact: '0917 111 2222', email: null, plan: PLAN, expiryDate: '2026-12-03', cloudId: accountId, photo: null });
    const [p] = await paymentsOf(m!.id);
    expect(p).toMatchObject({ id: paymentId, amount: 700, plan: PLAN });
    expect(p!.receiptNo).toMatch(/^2026-1212-S01$/);
    expect(p!.paidAt).toBe(formatDateTime(new Date('2026-12-12T02:00:00.000Z')));
    expect(cloud.waitingAccounts.size + cloud.waitingPayments.size).toBe(0);
  });

  it('counts a staff payment in the desk revenue', async () => {
    cloud.staffAddsMember({ name: 'Walk In', plan: PLAN, start: '2026-11-04', end: '2026-12-03', amount: 700 });
    await pull();
    const paid = (await api.request('GET', '/api/revenue?year=2026&month=12', undefined, token)).body;
    expect(paid.paymentsTotal).toBe(700);
  });

  it('applying twice changes nothing more', async () => {
    cloud.staffAddsMember({ name: 'Walk In', plan: PLAN, start: '2026-11-04', end: '2026-12-03', amount: 700 });
    await pull();
    await pull();
    expect(await members()).toHaveLength(1);
    expect(await paymentsOf((await members())[0]!.id)).toHaveLength(1);
  });

  it('applies a renewal to a member made on the desk: new payment, later end date, and the cloud copy follows', async () => {
    await api.request('POST', '/api/members', member(), token);
    await settle();
    const m = (await members())[0]!;
    cloud.staffRenews(m.cloudId, { plan: PLAN, start: '2026-12-04', end: '2027-01-03', amount: 700 });
    await pull();
    await settle();

    const after = (await members())[0]!;
    expect(after.expiryDate).toBe('2027-01-03');
    expect(await paymentsOf(m.id)).toHaveLength(2);
    expect(cloud.accounts.get(m.cloudId)!.expiryDate).toBe('2027-01-03');
  });

  it('never shortens a plan: an older renewal leaves the end date alone', async () => {
    await api.request('POST', '/api/members', member(), token);
    await settle();
    const m = (await members())[0]!;
    await api.request('POST', `/api/members/${m.id}/renew`, {}, token);
    await settle();
    cloud.staffRenews(m.cloudId, { plan: PLAN, start: '2026-12-04', end: '2027-01-03', amount: 700 });
    cloud.accounts.set(m.cloudId, { ...cloud.accounts.get(m.cloudId)!, expiryDate: '2027-01-03' });
    await pull();
    expect((await members())[0]!.expiryDate).toBe('2027-01-03');
  });

  it('takes a member number from the cloud and renumbers a desk member that has not reached the cloud yet', async () => {
    cloud.offline = true;
    await api.request('POST', '/api/members', member({ name: 'Desk Member', email: 'desk@example.com' }), token);
    cloud.offline = false;
    expect((await members())[0]!.memberId).toBe('M-001');
    // Staff add a member in the cloud that is also numbered M-001, before the desk member was sent.
    const { accountId } = cloud.staffAddsMember({ name: 'Phone Member', plan: PLAN, start: '2026-11-04', end: '2026-12-03', amount: 700 });
    expect(cloud.accounts.get(accountId)!.memberId).toBe('M-001');

    await pull();
    await settle();
    const all = await members();
    expect(all.map((x) => [x.name, x.memberId]).sort()).toEqual([['Desk Member', 'M-002'], ['Phone Member', 'M-001']]);
    expect([...cloud.accounts.values()].map((a) => a.memberId).sort()).toEqual(['M-001', 'M-002']);
  });

  it('gives a new desk member the next free number after taking in what staff added', async () => {
    cloud.staffAddsMember({ name: 'Phone One', plan: PLAN, start: '2026-11-04', end: '2026-12-03', amount: 700 });
    const created = await api.request('POST', '/api/members', member({ name: 'Desk Two', email: 'two@example.com' }), token);
    expect(created.body.member.memberId).toBe('M-002');
  });

  it('renumbers when the cloud refuses the number because another member holds it', async () => {
    cloud.offline = true;
    await api.request('POST', '/api/members', member({ name: 'Desk Member', email: 'desk@example.com' }), token);
    cloud.offline = false;
    // A member the desk has not heard of holds M-001 in the cloud; the pull comes back empty (the row is already applied).
    cloud.accounts.set('other', { id: 'other', memberId: 'M-001', name: 'Other', email: null, plan: PLAN, status: 'Active', joinedDate: null, expiryDate: null });
    await api.container.cloud.tick();
    await settle();
    expect((await members())[0]!.memberId).toBe('M-002');
    expect([...cloud.accounts.values()].find((a) => a.name === 'Desk Member')!.memberId).toBe('M-002');
  });

  it('takes in an email address that the member changed in the app', async () => {
    await api.request('POST', '/api/members', member(), token);
    const m = (await members())[0]!;
    cloud.memberChangesEmail(m.cloudId, 'fixed@example.com');
    await pull();
    await settle();
    expect((await members())[0]!.email).toBe('fixed@example.com');
    expect(cloud.accounts.get(m.cloudId)!.email).toBe('fixed@example.com');
  });

  describe('the owner and the member changing the same email', () => {
    const invited = async () => {
      await api.request('POST', '/api/members', member(), token);
      await api.request('POST', '/api/members/1/invite', {}, token);
      return (await members())[0]!;
    };

    it('does not send the old address back when the owner asks for a new code from a stale screen', async () => {
      const m = await invited();
      cloud.memberChangesEmail(m.cloudId, 'own@example.com');
      const res = await api.request('POST', `/api/members/${m.id}/invite`, { email: 'rose@example.com', replaces: 'rose@example.com' }, token);
      expect(res.status).toBe(200);
      expect(res.body.member.email).toBe('own@example.com');
      expect(cloud.signInEmails.get(m.cloudId)).toBe('own@example.com');
    });

    it("refuses the owner's change when the member changed it first", async () => {
      const m = await invited();
      cloud.memberChangesEmail(m.cloudId, 'own@example.com');
      const res = await api.request('POST', `/api/members/${m.id}/invite`, { email: 'owner.choice@example.com', replaces: 'rose@example.com' }, token);
      expect(res.status).toBe(400);
      expect(JSON.stringify(res.body)).toMatch('own@example.com');
      expect(cloud.signInEmails.get(m.cloudId)).toBe('own@example.com');
      expect((await members())[0]!.email).toBe('own@example.com');
    });

    it('saves other details from a form that still shows the old address', async () => {
      const m = await invited();
      cloud.memberChangesEmail(m.cloudId, 'own@example.com');
      const res = await api.request('PUT', `/api/members/${m.id}`, { email: 'rose@example.com', contact: '09998887777' }, token);
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ email: 'own@example.com', contact: '09998887777' });
    });

    it('does not overwrite an address staff added while the form was open', async () => {
      await api.request('POST', '/api/members', member(), token);
      const m = (await members())[0]!;
      api.container.database.connection.prepare('UPDATE members SET email = NULL').run();
      cloud.memberChangesEmail(m.cloudId, 'added.by.staff@example.com');
      const res = await api.request('PUT', `/api/members/${m.id}`, { email: 'typed@example.com', replaces: '' }, token);
      expect(res.status).toBe(400);
      expect((await members())[0]!.email).toBe('added.by.staff@example.com');
    });

    it('still edits a member when the internet is down', async () => {
      const m = await invited();
      cloud.offline = true;
      const res = await api.request('PUT', `/api/members/${m.id}`, { contact: '09998887777' }, token);
      expect(res.status).toBe(200);
      cloud.offline = false;
    });

    it('lets the owner change it on purpose, and only through the invite', async () => {
      const m = await invited();
      const form = await api.request('PUT', `/api/members/${m.id}`, { email: 'new@example.com' }, token);
      expect(form.status).toBe(400);
      const res = await api.request('POST', `/api/members/${m.id}/invite`, { email: 'new@example.com', replaces: 'rose@example.com' }, token);
      expect(res.body.member.email).toBe('new@example.com');
      expect(cloud.signInEmails.get(m.cloudId)).toBe('new@example.com');
    });
  });

  it('takes in an email address that staff added to a member who had none', async () => {
    await api.request('POST', '/api/members', member(), token);
    await settle();
    api.container.database.connection.prepare('UPDATE members SET email = NULL').run();
    const m = (await members())[0]!;
    cloud.accounts.set(m.cloudId, { ...cloud.accounts.get(m.cloudId)!, email: 'late@example.com' });
    cloud.waitingAccounts.add(m.cloudId);
    await pull();
    expect((await members())[0]!.email).toBe('late@example.com');
  });

  it('sends members that were never in the cloud when the app starts', async () => {
    cloud.offline = true;
    await api.request('POST', '/api/members', member(), token);
    // as if made before this version: no cloud id, nothing queued
    api.container.database.connection.prepare('DELETE FROM sync_outbox').run();
    api.container.database.connection.prepare('UPDATE members SET cloud_id = NULL').run();
    cloud.offline = false;
    expect(cloud.accounts.size).toBe(0);

    api.container.cloud.start(60_000);
    for (let i = 0; i < 200 && cloud.accounts.size === 0; i++) await new Promise((r) => setTimeout(r, 10));
    api.container.cloud.stop();
    expect([...cloud.accounts.values()][0]).toMatchObject({ name: 'Rose Garcia', memberId: 'M-001' });
    expect(cloud.payments.size).toBe(1);
  });

  it('leaves a payment waiting until its member is here', async () => {
    const orphan = { id: 'p1', accountId: 'nobody', receiptNo: '2026-1212-S09', amount: 70, plan: PLAN, periodStart: '2026-12-12', periodEnd: '2026-12-12', paidAt: '2026-12-12T02:00:00.000Z' };
    cloud.payments.set('p1', orphan);
    cloud.waitingPayments.add('p1');
    await pull();
    expect(cloud.waitingPayments.has('p1')).toBe(true);
  });
});
