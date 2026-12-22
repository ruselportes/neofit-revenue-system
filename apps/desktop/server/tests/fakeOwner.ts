import { CloudUnavailableError } from '../src/errors';
import type { IOwnerVerifier, OwnerCheck, OwnerSignIn } from '../src/cloud/OwnerVerifier';

export const OWNER = { email: 'owner@neofit.test', password: 'test-pass-1234' };
export const CODE = '12345678';

type Kind = 'owner' | 'staff' | 'member' | 'disabled-owner';

/**
 * Stands in for the gym's Supabase accounts: the owner, plus staff and member accounts that also have passwords and
 * can get codes. The emailed code is always 12345678. `offline` makes every call fail as if there were no internet.
 */
export class FakeOwner implements IOwnerVerifier {
  offline = false;
  sent: string[] = [];
  signIns = 0;
  readonly accounts = new Map<string, { kind: Kind; password: string }>([
    [OWNER.email, { kind: 'owner', password: OWNER.password }],
    ['staff@neofit.test', { kind: 'staff', password: OWNER.password }],
    ['member@neofit.test', { kind: 'member', password: OWNER.password }],
  ]);

  async signIn(email: string, password: string): Promise<OwnerSignIn> {
    this.reach();
    this.signIns++;
    const account = this.accounts.get(email);
    if (!account || account.password !== password) return 'bad-login';
    return account.kind === 'owner' ? 'owner' : 'not-owner';
  }

  async sendCode(email: string): Promise<void> {
    this.reach();
    this.sent.push(email);
  }

  async resetPassword(email: string, code: string, newPassword: string): Promise<OwnerCheck> {
    this.reach();
    const account = this.accounts.get(email);
    if (code !== CODE || !account) return 'bad-code';
    if (account.kind !== 'owner') return 'not-owner';
    account.password = newPassword;
    return 'owner';
  }

  private reach(): void {
    if (this.offline) throw new CloudUnavailableError();
  }
}
