import { ValidationError } from '@neofit/core';
import type { IOwnerVerifier } from '../cloud/OwnerVerifier';
import { CloudNotConfiguredError, UnauthorizedError } from '../errors';
import type { AuthService, LoginResult } from './AuthService';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;

/**
 * "Forgot password?" on the desktop sign-in screen. The gym owner proves who they are with a code emailed by the gym's
 * Supabase project (the same code the phone uses) and chooses a new password. Only an active OWNER account passes:
 * staff and members, who can also get codes, are refused.
 *
 * The new password is the owner's cloud password, so it also changes on the phone. This computer saves it as its
 * sign-in at the same time. It needs the internet.
 */
export class EmailResetService {
  private readonly failures = new Map<string, { count: number; lockedUntil: number }>();

  constructor(
    private readonly verifier: IOwnerVerifier | undefined,
    private readonly auth: AuthService,
    private readonly now: () => number = Date.now,
  ) {}

  /** Emails a code. The answer is the same whether or not the address is the owner's. */
  async request(email: unknown): Promise<void> {
    const verifier = this.need();
    await verifier.sendCode(this.email(email));
  }

  async verify(email: unknown, code: unknown, newPassword: unknown, remember = false): Promise<LoginResult> {
    const verifier = this.need();
    const address = this.email(email);
    const token = typeof code === 'string' ? code.replace(/\D/g, '') : '';
    if (token.length < 6 || token.length > 10) throw new ValidationError('Enter the full code from the email.');
    if (typeof newPassword !== 'string' || newPassword.length < 8) throw new ValidationError('Password must be at least 8 characters.');

    const state = this.failures.get(address);
    if (state && state.lockedUntil > this.now()) throw new UnauthorizedError('Too many wrong codes. Try again in 15 minutes.');

    const result = await verifier.resetPassword(address, token, newPassword);
    if (result !== 'owner') {
      const lockEnded = state !== undefined && state.lockedUntil !== 0 && state.lockedUntil <= this.now();
      const count = (lockEnded ? 0 : (state?.count ?? 0)) + 1;
      this.failures.set(address, { count, lockedUntil: count >= MAX_ATTEMPTS ? this.now() + LOCK_MS : 0 });
      throw new UnauthorizedError(
        result === 'not-owner'
          ? 'Only the gym owner can reset the desktop password. Use the owner\u2019s email address.'
          : 'That code is wrong or has expired. Ask for a new one.',
      );
    }

    this.failures.delete(address);
    // The account's password changes, which ends every earlier login (including "Keep me signed in").
    return this.auth.signInConfirmedOwner(address, newPassword, remember);
  }

  private need(): IOwnerVerifier {
    if (!this.verifier) {
      throw new CloudNotConfiguredError('Resetting the password needs the installed app (with the gym\u2019s cloud settings) and the internet.');
    }
    return this.verifier;
  }

  private email(raw: unknown): string {
    const v = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
    if (!EMAIL.test(v)) throw new ValidationError('Enter a valid email address.');
    return v;
  }
}
