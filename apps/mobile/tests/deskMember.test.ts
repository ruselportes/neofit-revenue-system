import { describe, expect, it } from 'vitest';
import { toDeskMember } from '../src/cloud/repositories';

const row = { id: 'a1', member_id: 'M-001', name: 'Rose Garcia', plan: 'Regular Plan - Monthly (No Treadmill)', status: 'Active' };

describe('toDeskMember', () => {
  it('reads has_signed_in from the staff_members view', () => {
    expect(toDeskMember({ ...row, has_signed_in: true }).hasSignedIn).toBe(true);
    expect(toDeskMember({ ...row, has_signed_in: false }).hasSignedIn).toBe(false);
  });

  it('keeps a signed-in member signed in after a renewal (the function returns user_id, not has_signed_in)', () => {
    expect(toDeskMember({ ...row, user_id: 'u1' }).hasSignedIn).toBe(true);
  });

  it('treats a member with no member-app account as not signed in', () => {
    expect(toDeskMember({ ...row, user_id: null }).hasSignedIn).toBe(false);
    expect(toDeskMember(row).hasSignedIn).toBe(false);
  });
});
