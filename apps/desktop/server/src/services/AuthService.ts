import { ValidationError } from '@neofit/core';
import type { IOwnerVerifier, OwnerSignIn } from '../cloud/OwnerVerifier';
import { CloudUnavailableError, ConflictError, TooManyAttemptsError, UnauthorizedError } from '../errors';
import type { UserRecord } from '../models';
import type { UserRepository } from '../repositories/UserRepository';
import { AttemptLimiter } from './AttemptLimiter';
import { type IPasswordHasher, type TokenService } from './security';

export interface LoginResult {
  token: string;
  email: string;
  role: string;
  /**
   * True when the cloud just confirmed an owner login that differs from the one this computer has saved for the cloud
   * connection (or none is saved yet). The desktop app then saves it, which restarts the app.
   */
  saveCloudLogin?: boolean;
}

/** The owner login saved for the cloud connection, if any (from neofit-config.json). */
export type SavedCloudLogin = () => { ownerEmail: string; ownerPassword: string } | undefined;

/**
 * Signs in the gym owner, who is the one person who uses the desktop.
 *
 * With the gym's cloud keys (the installed app) the email and password are those of the owner's account in the gym's
 * Supabase project, the same as on the phone. Supabase checks them first. Without the internet, the password this
 * computer last saw confirmed by Supabase still works, so the gym can keep working offline. A password Supabase refuses
 * is refused here too, even if it was the saved one (the owner may have changed it).
 *
 * Without the cloud keys (development runs and tests) there is one local administrator account.
 */
export class AuthService {
  /** Compared against when the email is unknown, so a wrong email and a wrong password take equally long. */
  private dummyHash: Promise<string> | null = null;
  /** Wrong passwords per email: 8 in 15 minutes lock that email for 5 minutes. */
  private readonly emailLimiter: AttemptLimiter;
  /**
   * Wrong passwords from all emails together: 60 in a minute lock sign-in for a minute. Checking a password is slow
   * (bcrypt runs on the one thread that serves the whole app), so a flood of guesses is turned away before any
   * hashing, which keeps the rest of the app responsive.
   */
  private readonly floodLimiter: AttemptLimiter;

  constructor(
    private readonly users: UserRepository,
    private readonly hasher: IPasswordHasher,
    private readonly tokens: TokenService,
    private readonly now: () => number = Date.now,
    private readonly owner?: IOwnerVerifier,
    private readonly savedCloudLogin: SavedCloudLogin = () => undefined,
  ) {
    this.emailLimiter = new AttemptLimiter(now, 8, 15 * 60_000, 5 * 60_000);
    this.floodLimiter = new AttemptLimiter(now, 60, 60_000, 60_000);
  }

  /** True when sign-in uses the gym owner's cloud account (the installed app). */
  get ownerSignIn(): boolean {
    return this.owner !== undefined;
  }

  /** `remember` is the "Keep me signed in" choice: it makes a token that lasts 30 days instead of 24 hours. */
  async login(email: unknown, password: unknown, remember = false): Promise<LoginResult> {
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      throw new ValidationError('Email and password are required.');
    }
    const key = email.trim().toLowerCase();
    const waitMs = Math.max(this.emailLimiter.lockedFor(key), this.floodLimiter.lockedFor('all'));
    if (waitMs > 0) {
      const minutes = Math.max(1, Math.ceil(waitMs / 60_000));
      throw new TooManyAttemptsError(`Too many sign-in attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`);
    }
    if (!this.owner) return this.localLogin(key, password, remember, false);

    let check: OwnerSignIn | 'offline';
    try {
      check = await this.owner.signIn(key, password);
    } catch (err) {
      if (!(err instanceof CloudUnavailableError)) throw err;
      check = 'offline';
    }
    if (check === 'offline') return this.localLogin(key, password, remember, true);
    if (check !== 'owner') {
      this.failed(key);
      throw new UnauthorizedError(
        check === 'not-owner' ? 'Only the gym owner’s account can sign in on the desktop.' : 'Invalid email or password.',
      );
    }
    this.emailLimiter.clear(key);
    const user = await this.rememberOwner(key, password);
    return { ...this.session(user, remember), saveCloudLogin: this.cloudLoginDiffers(key, password) };
  }

  /**
   * Called after the cloud confirmed a new owner password (forgot password by emailed code): saves it as this
   * computer's sign-in and signs in, without asking the cloud again.
   */
  async signInConfirmedOwner(email: string, password: string, remember: boolean): Promise<LoginResult> {
    const key = email.trim().toLowerCase();
    this.emailLimiter.clear(key);
    const user = await this.rememberOwner(key, password);
    return { ...this.session(user, remember), saveCloudLogin: this.cloudLoginDiffers(key, password) };
  }

  /** True while the login is still the current one: the person exists and no sign-out or password change came after it. */
  isCurrent(claims: { sub: string; ver: number }): boolean {
    return this.currentUser(claims) !== undefined;
  }

  /**
   * Called when the app opens with a saved login. Gives a fresh token (so a remembered login slides forward another
   * 30 days) and the person's details, or refuses if the login is no longer current.
   */
  renew(claims: { sub: string; ver: number; rem: boolean }): LoginResult {
    const user = this.currentUser(claims);
    if (!user) throw new UnauthorizedError('Sign in required.');
    return this.session(user, claims.rem);
  }

  /** Sign out: every saved login of this person stops working, on every window. */
  endSessions(userId: unknown): void {
    const user = this.users.findById(Number(userId));
    if (user) this.users.endSessions(user.id);
  }

  /** True until a local administrator account has been made. Never with owner sign-in: the owner account is used. */
  needsSetup(): boolean {
    return !this.owner && this.users.count() === 0;
  }

  /** First-run setup of the local administrator (development runs only). Works once. */
  async setup(email: unknown, password: unknown, remember = false): Promise<LoginResult> {
    if (this.owner) throw new ConflictError('Sign in with the gym owner’s account, the same one as on the phone.');
    if (!this.needsSetup()) throw new ConflictError('The administrator account already exists.');
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      throw new ValidationError('Enter a valid email address.');
    }
    if (typeof password !== 'string' || password.length < 8) throw new ValidationError('Password must be at least 8 characters.');
    this.users.insert(email.trim(), await this.hasher.hash(password), 'admin');
    return this.login(email, password, remember);
  }

  /** Creates the local administrator on the first run (development runs only), when the users table is empty. */
  async seedAdmin(email: string | undefined, password: string | undefined): Promise<boolean> {
    if (this.owner || !email || !password || this.users.count() > 0) return false;
    this.users.insert(email.trim(), await this.hasher.hash(password), 'admin');
    return true;
  }

  /**
   * Checks the password against this computer's account. With owner sign-in and no internet, only a password the cloud
   * confirmed before is accepted, so a password set on this computer alone never opens the app.
   */
  private async localLogin(key: string, password: string, remember: boolean, offline: boolean): Promise<LoginResult> {
    const user = this.users.findByEmail(key);
    if (offline && !this.users.findAdmin()?.ownerVerified) {
      throw new CloudUnavailableError('The first sign-in on this computer needs the internet.');
    }
    const usable = user && (!offline || user.ownerVerified) ? user : undefined;
    const valid = await this.hasher.verify(password, usable?.passwordHash ?? (await this.dummy()));
    if (!usable || !valid) {
      this.failed(key);
      throw new UnauthorizedError('Invalid email or password.');
    }
    this.emailLimiter.clear(key);
    return this.session(usable, remember);
  }

  /**
   * Keeps the confirmed owner login as this computer's account. The hash is rewritten only when the password changed
   * (rewriting ends every saved login), so a normal sign-in leaves "Keep me signed in" on other windows alone.
   */
  private async rememberOwner(email: string, password: string): Promise<UserRecord> {
    const admin = this.users.findAdmin();
    const same = admin !== undefined && admin.email.toLowerCase() === email && (await this.hasher.verify(password, admin.passwordHash));
    if (same) {
      if (!admin.ownerVerified) this.users.markOwnerVerified(admin.id);
    } else {
      this.users.saveOwner(email, await this.hasher.hash(password));
    }
    return this.users.findAdmin()!;
  }

  /**
   * The person a login belongs to, if it still counts. With owner sign-in, a login saved by an older version for a
   * local administrator account does not count: the cloud never confirmed that account as the owner's.
   */
  private currentUser(claims: { sub: string; ver: number }): UserRecord | undefined {
    const user = this.users.findById(Number(claims.sub));
    if (!user || user.sessionVersion !== claims.ver) return undefined;
    return this.owner && !user.ownerVerified ? undefined : user;
  }

  private cloudLoginDiffers(email: string, password: string): boolean {
    const saved = this.savedCloudLogin();
    return !saved || saved.ownerEmail.trim().toLowerCase() !== email || saved.ownerPassword !== password;
  }

  private failed(key: string): void {
    this.emailLimiter.fail(key);
    this.floodLimiter.fail('all');
  }

  private session(user: Pick<UserRecord, 'id' | 'email' | 'role' | 'sessionVersion'>, remember: boolean): LoginResult {
    return {
      token: this.tokens.sign({ sub: String(user.id), email: user.email, role: user.role, ver: user.sessionVersion, rem: remember }),
      email: user.email,
      role: user.role,
    };
  }

  private dummy(): Promise<string> {
    return (this.dummyHash ??= this.hasher.hash('not-a-real-password'));
  }
}
