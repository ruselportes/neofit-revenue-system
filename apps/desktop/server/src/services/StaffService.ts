import { ValidationError } from '@neofit/core';
import type { ICloudStaff, StaffAccount } from '../cloud/ports';
import { Body } from '../util/validate';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function checkId(id: string): string {
  if (!UUID.test(id)) throw new ValidationError('Invalid id.');
  return id;
}

/**
 * Staff accounts of the phone app, managed by the owner. A new account gets an emailed sign-in code; the staff member
 * signs in with it on the phone and creates their own password, so nobody else ever knows it. The cloud refuses an
 * email that already belongs to a member or to another account.
 */
export class StaffService {
  constructor(private readonly cloud: ICloudStaff) {}

  list(): Promise<StaffAccount[]> {
    return this.cloud.list();
  }

  add(raw: unknown): Promise<{ codeSent: boolean }> {
    const body = new Body(raw);
    const fullName = body.personName('fullName', 100);
    const email = body.optionalEmail('email');
    if (!email) throw new ValidationError("Enter the staff member's email address.");
    return this.cloud.add(fullName, email.toLowerCase());
  }

  setActive(id: string, raw: unknown): Promise<void> {
    const isActive = (raw as { isActive?: unknown } | null)?.isActive;
    if (typeof isActive !== 'boolean') throw new ValidationError('isActive must be true or false.');
    return this.cloud.setActive(checkId(id), isActive);
  }

  resendCode(id: string): Promise<void> {
    return this.cloud.resendCode(checkId(id));
  }
}
