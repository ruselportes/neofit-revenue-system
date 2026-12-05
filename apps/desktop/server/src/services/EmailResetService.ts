import { ValidationError } from '@neofit/core';
import type { IOwnerVerifier } from '../cloud/OwnerVerifier';
import { CloudNotConfiguredError, UnauthorizedError } from '../errors';
import type { UserRepository } from '../repositories/UserRepository';
import type { AuthService, LoginResult } from './AuthService';
import type { IPasswordHasher } from './security';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;

/**
 * "Forgot password? Email me a code" on the desktop sign-in screen. The gym owner proves who they are with a code
 * emailed by the gym's Supabase project (the same code the phone uses). Only an active OWNER account passes: staff and
 * members, who can also get codes, are refused. Then the desktop's administrator account gets the new password.
 *
 * The desktop has one administrator account, so that is the one reset; its email may differ from the owner's cloud
 * email and is returned so the screen can show it. The recovery key is left as it is (it still works offline).
 */
export class EmailResetService {
  private readonly failures = new Map<string, { count: number; lockedUntil: number }>();

  constructor(
    private readonly verifier: IOwnerVerifier | undefined,
    private readonly users: UserRepository,
    private readonly hasher: IPasswordHasher,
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

    const admin = this.users.findAdmin();
    if (!admin) throw new ValidationError('There is no administrator account on this computer yet. Create it first.');

    const result = await verifier.verifyOwner(address, token);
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
    // Raises the session version too, so every earlier login (including "Keep me signed in") stops working.
    this.users.setPassword(admin.id, await this.hasher.hash(newPassword));
    return this.auth.login(admin.email, newPassword, remember);
  }

  private need(): IOwnerVerifier {
    if (!this.verifier) {
      throw new CloudNotConfiguredError('Resetting by email needs the installed app (with the gym\u2019s cloud settings) and the internet. Use the recovery key instead.');
    }
    return this.verifier;
  }

  private email(raw: unknown): string {
    const v = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
    if (!EMAIL.test(v)) throw new ValidationError('Enter a valid email address.');
    return v;
  }
}
