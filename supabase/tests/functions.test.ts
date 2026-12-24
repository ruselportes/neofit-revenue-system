import { describe, expect, it } from 'vitest';
import {
  buildReminder,
  chunk,
  daysLeft,
  dueExpiryDates,
  manilaToday,
  readTickets,
  type DueAccount,
} from '../functions/_shared/reminders';
import { emailChangeConflict, inviteAddress, isAlreadyRegistered, mayManageMembers, parseAccessRequest } from '../functions/_shared/access';
import { emailTakenMessage, parseStaffRequest } from '../functions/_shared/staff';

const account = (over: Partial<DueAccount> = {}): DueAccount => ({
  id: 'a1',
  plan: 'Regular Plan - Monthly (No Treadmill)',
  expiry_date: '2026-11-11',
  push_token: 'ExponentPushToken[abc]',
  last_reminder_on: null,
  ...over,
});

describe('Philippine date', () => {
  it('is already tomorrow in Manila at 18:00 UTC', () => {
    expect(manilaToday(new Date('2026-11-04T18:00:00Z'))).toBe('2026-11-05');
  });
  it('is still the same day at 15:59 UTC', () => {
    expect(manilaToday(new Date('2026-11-04T15:59:00Z'))).toBe('2026-11-04');
  });
  it('is 8:00 AM in Manila at 00:00 UTC, when pg_cron runs', () => {
    expect(manilaToday(new Date('2026-11-04T00:00:00Z'))).toBe('2026-11-04');
  });
});

describe('reminder days', () => {
  it('counts days left', () => {
    expect(daysLeft('2026-11-04', '2026-11-11')).toBe(7);
    expect(daysLeft('2026-12-30', '2027-01-02')).toBe(3);
  });
  it('lists the expiry dates that are due today', () => {
    expect(dueExpiryDates('2026-11-04')).toEqual(['2026-11-11', '2026-11-07', '2026-11-05']);
  });
});

describe('reminder messages (Table 26.0)', () => {
  const today = '2026-11-04';
  it('7 days', () => {
    expect(buildReminder(account({ expiry_date: '2026-11-11' }), today)).toMatchObject({
      priority: 'high',
      channelId: 'reminders',
      to: 'ExponentPushToken[abc]',
      title: 'Your membership expires in 7 days',
      body: 'Your plan ends on Nov 11, 2026. Renew at the front desk on your next visit.',
      data: { screen: 'home' },
    });
  });
  it('3 days names the plan and the weekday', () => {
    expect(buildReminder(account({ expiry_date: '2026-11-07' }), today)).toMatchObject({
      title: 'Your membership expires in 3 days',
      body: 'Your Regular Plan - Monthly (No Treadmill) plan ends on Saturday, Nov 7, 2026. Renew at the NeoFit front desk to keep it active.',
    });
  });
  it('1 day', () => {
    expect(buildReminder(account({ expiry_date: '2026-11-05' }), today)).toMatchObject({
      title: 'Your membership expires tomorrow',
      body: 'Your plan ends tomorrow, Nov 5, 2026. Renew at the NeoFit front desk to keep it active.',
    });
  });
  it('sends nothing on other days, without a token, or twice on one day', () => {
    expect(buildReminder(account({ expiry_date: '2026-11-09' }), today)).toBeNull();
    expect(buildReminder(account({ push_token: '' }), today)).toBeNull();
    expect(buildReminder(account({ last_reminder_on: today }), today)).toBeNull();
  });
});

describe('push results', () => {
  it('marks accepted messages and flags tokens that are no longer valid', () => {
    const outcome = readTickets(['a', 'b', 'c', 'd'], [
      { status: 'ok' },
      { status: 'error', details: { error: 'DeviceNotRegistered' } },
      { status: 'error', details: { error: 'MessageRateExceeded' } },
      { status: 'ok' },
    ]);
    expect(outcome).toEqual({ sent: ['a', 'd'], invalidTokens: ['b'] });
  });
  it('splits into batches', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
});

describe('member-access rules', () => {
  const id = '3f2c1c52-8a36-4c3e-9d57-0a8d9a5e1b11';
  it('accepts invite and remove for a UUID', () => {
    expect(parseAccessRequest({ action: 'invite', accountId: id })).toEqual({ ok: true, value: { action: 'invite', accountId: id } });
    expect(parseAccessRequest({ action: 'remove', accountId: id }).ok).toBe(true);
  });
  it('rejects anything else', () => {
    expect(parseAccessRequest(null).ok).toBe(false);
    expect(parseAccessRequest({ action: 'promote', accountId: id }).ok).toBe(false);
    expect(parseAccessRequest({ action: 'invite', accountId: "1'; drop table" }).ok).toBe(false);
  });
  it('takes a new email only together with the one it replaces', () => {
    expect(parseAccessRequest({ action: 'invite', accountId: id, email: ' New@Example.com ', replaces: 'old@example.com' })).toEqual({
      ok: true,
      value: { action: 'invite', accountId: id, email: 'new@example.com', replaces: 'old@example.com' },
    });
    expect(parseAccessRequest({ action: 'invite', accountId: id, email: 'new@example.com' }).ok).toBe(false);
    expect(parseAccessRequest({ action: 'invite', accountId: id, email: 'nope', replaces: '' }).ok).toBe(false);
  });
  it('refuses to overwrite an address that changed in the meantime', () => {
    expect(emailChangeConflict('old@example.com', 'new@example.com', 'old@example.com')).toBeNull();
    expect(emailChangeConflict(null, 'new@example.com', '')).toBeNull();
    expect(emailChangeConflict('new@example.com', 'new@example.com', 'old@example.com')).toBeNull();
    expect(emailChangeConflict('members.own@example.com', 'new@example.com', 'old@example.com')).toMatch('members.own@example.com');
  });
  it('never moves a sign-in on a staff resend', () => {
    expect(inviteAddress({ signIn: 'a@x.com', record: 'b@x.com', isOwner: false })).toEqual({ address: 'a@x.com', writeRecord: false });
    expect(inviteAddress({ signIn: 'a@x.com', record: 'a@x.com', isOwner: false })).toEqual({ address: 'a@x.com', writeRecord: false });
  });
  it("applies an older desktop's saved edit only on the owner's call, and a typed change writes the row", () => {
    expect(inviteAddress({ signIn: 'a@x.com', record: 'b@x.com', isOwner: true })).toEqual({ address: 'b@x.com', writeRecord: false });
    expect(inviteAddress({ signIn: 'a@x.com', record: 'a@x.com', requested: 'c@x.com', isOwner: true })).toEqual({ address: 'c@x.com', writeRecord: true });
    expect(inviteAddress({ signIn: null, record: null, requested: 'c@x.com', isOwner: true })).toEqual({ address: 'c@x.com', writeRecord: true });
    expect(inviteAddress({ signIn: null, record: 'b@x.com', isOwner: false })).toEqual({ address: 'b@x.com', writeRecord: false });
  });
  it('lets only an active owner manage members', () => {
    expect(mayManageMembers({ role: 'owner', is_active: true })).toBe(true);
    expect(mayManageMembers({ role: 'owner', is_active: false })).toBe(false);
    expect(mayManageMembers({ role: 'staff', is_active: true })).toBe(false);
    expect(mayManageMembers(null)).toBe(false);
  });
  it('recognises an existing account', () => {
    expect(isAlreadyRegistered({ code: 'email_exists' })).toBe(true);
    expect(isAlreadyRegistered({ message: 'A user with this email address has already been registered' })).toBe(true);
    expect(isAlreadyRegistered({ message: 'rate limit' })).toBe(false);
    expect(isAlreadyRegistered(null)).toBe(false);
  });
});

describe('staff-access rules', () => {
  it('accepts a new staff member with a tidied name and a lowercased email', () => {
    expect(parseStaffRequest({ action: 'add', email: '  Ana.Cruz@Gmail.com ', fullName: '  Ana   Cruz ' })).toEqual({
      ok: true,
      value: { action: 'add', email: 'ana.cruz@gmail.com', fullName: 'Ana Cruz' },
    });
  });
  it('refuses a missing name or a bad email', () => {
    expect(parseStaffRequest({ action: 'add', email: 'ana@gmail.com', fullName: '  ' }).ok).toBe(false);
    // The database refuses names shorter than 2 characters (profiles_full_name_check).
    expect(parseStaffRequest({ action: 'add', email: 'ana@gmail.com', fullName: ' A ' }).ok).toBe(false);
    expect(parseStaffRequest({ action: 'add', email: 'not-an-email', fullName: 'Ana' }).ok).toBe(false);
    expect(parseStaffRequest({ action: 'add', fullName: 'Ana' }).ok).toBe(false);
  });
  it('sends a code again only for a real account id', () => {
    expect(parseStaffRequest({ action: 'resend', profileId: '6f1c8a52-3d1e-4b7a-9c2f-0a1b2c3d4e5f' }).ok).toBe(true);
    expect(parseStaffRequest({ action: 'resend', profileId: 'x' }).ok).toBe(false);
  });
  it('refuses unknown actions', () => {
    expect(parseStaffRequest({ action: 'delete' }).ok).toBe(false);
    expect(parseStaffRequest(null).ok).toBe(false);
  });
  it("never gives a member's or an existing account's email to new staff", () => {
    expect(emailTakenMessage({ member: true, staff: false })).toMatch(/belongs to a member/);
    expect(emailTakenMessage({ member: false, staff: true })).toMatch(/already has a staff or owner account/);
    expect(emailTakenMessage({ member: false, staff: false })).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// member-desk: staff add and renew members
// ---------------------------------------------------------------------------
import * as core from '../../packages/core/src';
import * as desk from '../functions/_shared/desk';

describe('member-desk request', () => {
  it('accepts a new member and tidies the name and email', () => {
    const r = desk.parseDeskRequest({ action: 'add', name: '  Rose   Garcia ', contact: '0917 123 4567', email: ' Rose@Example.COM ', plan: 'Regular Plan - Monthly (No Treadmill)' });
    expect(r).toEqual({ ok: true, value: { action: 'add', name: 'Rose Garcia', contact: '0917 123 4567', email: 'rose@example.com', plan: 'Regular Plan - Monthly (No Treadmill)', startDate: null } });
  });
  it('lets the email and contact be empty', () => {
    expect(desk.parseDeskRequest({ action: 'add', name: 'Al', plan: 'x' }).ok).toBe(true);
  });
  it('refuses a short name, a bad contact, a bad email, a bad date and a missing plan', () => {
    const base = { action: 'add', name: 'Rose Garcia', plan: 'p' };
    expect(desk.parseDeskRequest({ ...base, name: 'R' }).ok).toBe(false);
    expect(desk.parseDeskRequest({ ...base, contact: 'call me' }).ok).toBe(false);
    expect(desk.parseDeskRequest({ ...base, contact: '123' }).ok).toBe(false);
    expect(desk.parseDeskRequest({ ...base, email: 'nope' }).ok).toBe(false);
    expect(desk.parseDeskRequest({ ...base, startDate: '2026-13-40' }).ok).toBe(false);
    expect(desk.parseDeskRequest({ ...base, plan: '' }).ok).toBe(false);
  });
  it('accepts a renewal and an email change, and refuses an unknown action', () => {
    const id = '11111111-1111-4111-8111-111111111111';
    expect(desk.parseDeskRequest({ action: 'renew', accountId: id })).toEqual({ ok: true, value: { action: 'renew', accountId: id, plan: null } });
    expect(desk.parseDeskRequest({ action: 'renew', accountId: 'x' }).ok).toBe(false);
    expect(desk.parseDeskRequest({ action: 'setEmail', accountId: id, email: 'A@B.co' })).toEqual({ ok: true, value: { action: 'setEmail', accountId: id, email: 'a@b.co' } });
    expect(desk.parseDeskRequest({ action: 'delete' }).ok).toBe(false);
    expect(desk.parseDeskRequest(null).ok).toBe(false);
  });
  it('lets active staff and owners use the desk, nobody else', () => {
    expect(desk.mayUseDesk({ role: 'staff', is_active: true })).toBe(true);
    expect(desk.mayUseDesk({ role: 'owner', is_active: true })).toBe(true);
    expect(desk.mayUseDesk({ role: 'staff', is_active: false })).toBe(false);
    expect(desk.mayUseDesk(null)).toBe(false);
  });
  it('refuses a start date more than a month from today', () => {
    expect(desk.startDateProblem('2026-12-12', '2026-12-12')).toBeNull();
    expect(desk.startDateProblem('2026-10-01', '2026-12-12')).not.toBeNull();
    expect(desk.startDateProblem('2027-02-01', '2026-12-12')).not.toBeNull();
  });
});

describe('the function’s copy of the pricing rules agrees with the core', () => {
  const rates = [
    { category: 'Regular Plan', type: 'No Treadmill', monthly: 700, semi: 350, daily: 70 },
    { category: 'Regular Plan', type: 'With Treadmill', monthly: 900, semi: 450, daily: 90 },
    { category: 'Student/Senior Plan', type: 'No Treadmill', monthly: 600, semi: 300, daily: 60 },
    { category: 'Student/Senior Plan', type: 'With Treadmill', monthly: 800, semi: 400, daily: 80 },
  ];
  const plans = ['Regular Plan - Monthly (No Treadmill)', 'Regular Plan - Semi-Monthly (With Treadmill)', 'Student/Senior Plan - Daily (No Treadmill)', 'senior monthly with treadmill', 'garbage'];
  const days = ['2026-01-31', '2026-02-28', '2028-02-29', '2026-12-12', '2026-12-31', '2027-03-31'];

  it('adds days and months the same way', () => {
    for (const d of days) for (const n of [-31, -1, 1, 14, 30]) expect(desk.addDays(d, n)).toBe(core.addDays(d, n));
    for (const d of days) for (const n of [1, 2, 12]) expect(desk.addMonths(d, n)).toBe(core.addMonths(d, n));
  });
  it('works out the status the same way', () => {
    for (const j of [null, '2026-12-01', '2026-12-20']) for (const e of [null, '2026-12-05', '2026-12-12', '2026-12-19', '2027-02-01']) {
      expect(desk.statusFor(j, e, '2026-12-12')).toBe(core.statusFor(j, e, '2026-12-12'));
    }
  });
  it('gives the same terms for joining and renewing', () => {
    for (const plan of plans) for (const start of days) for (const today of ['2026-12-12', '2027-01-01']) {
      expect(desk.joinTerms(rates, plan, start, today)).toEqual(core.joinTerms(rates, plan, start, today));
      for (const expiry of [null, '2026-12-01', '2026-12-12', '2027-01-20']) {
        const cur = { expiryDate: expiry, joinedDate: '2026-11-01' };
        expect(desk.renewTerms(rates, plan, cur, today)).toEqual(core.renewTerms(rates, plan, cur, today));
      }
    }
  });
});
