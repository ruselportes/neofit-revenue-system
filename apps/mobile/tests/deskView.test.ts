import { describe, expect, it } from 'vitest';
import type { DeskMember } from '../src/cloud/types';
import { choicesOf, filterMembers, inviteAction, matchesSearch, planTextOf, shownStatus } from '../src/deskView';

const member = (over: Partial<DeskMember> = {}): DeskMember => ({
  id: 'a1', memberId: 'M-001', name: 'Rose Garcia', contact: '0917 123 4567', email: 'rose@example.com',
  plan: 'Regular Plan - Monthly (No Treadmill)', status: 'Active', joinedDate: '2026-11-16', expiryDate: '2026-12-16',
  invitedAt: null, hasSignedIn: false, avatarPath: null, ...over,
});

describe('plan choices', () => {
  it('builds the plan text the whole system uses, and reads it back', () => {
    const text = planTextOf('Student/Senior Plan', 'Semi-Monthly', 'With Treadmill');
    expect(text).toBe('Student/Senior Plan - Semi-Monthly (With Treadmill)');
    expect(choicesOf(text)).toEqual({ category: 'Student/Senior Plan', period: 'Semi-Monthly', treadmill: 'With Treadmill' });
    expect(choicesOf('garbage')).toEqual({ category: 'Regular Plan', period: 'Monthly', treadmill: 'No Treadmill' });
  });
});

describe('finding members', () => {
  const rose = member();
  const ian = member({ id: 'a2', memberId: 'M-002', name: 'Ian Cruz', contact: '0918 000 1111', email: null, expiryDate: '2026-12-01' });

  it('searches by name, number, phone or email, in any letter case', () => {
    expect(matchesSearch(rose, 'rose')).toBe(true);
    expect(matchesSearch(rose, 'M-001')).toBe(true);
    expect(matchesSearch(rose, '4567')).toBe(true);
    expect(matchesSearch(rose, 'ROSE@EXAMPLE')).toBe(true);
    expect(matchesSearch(ian, 'rose')).toBe(false);
    expect(matchesSearch(ian, '')).toBe(true);
  });

  it('works out the status from the dates, so a day-old stored status does not matter', () => {
    expect(shownStatus(rose, '2026-12-12')).toBe('Expiring Soon');
    expect(shownStatus(ian, '2026-12-12')).toBe('Expired');
    expect(shownStatus(member({ expiryDate: '2027-02-01' }), '2026-12-12')).toBe('Active');
  });

  it('filters by status and search together', () => {
    const all = [rose, ian];
    expect(filterMembers(all, '', 'all', '2026-12-12')).toHaveLength(2);
    expect(filterMembers(all, '', 'Expired', '2026-12-12').map((m) => m.name)).toEqual(['Ian Cruz']);
    expect(filterMembers(all, 'rose', 'Expired', '2026-12-12')).toEqual([]);
  });
});

describe('the invite button', () => {
  it('offers Send invite to a member with an email who was never invited', () => {
    expect(inviteAction(member())?.title).toBe('Send invite');
  });
  it('offers Resend invite after an invite', () => {
    expect(inviteAction(member({ invitedAt: '2026-12-12T01:00:00Z' }))?.title).toBe('Resend invite');
  });
  it('offers nothing without an email address, or once the member has signed in', () => {
    expect(inviteAction(member({ email: null }))).toBeNull();
    expect(inviteAction(member({ hasSignedIn: true }))).toBeNull();
  });
});
