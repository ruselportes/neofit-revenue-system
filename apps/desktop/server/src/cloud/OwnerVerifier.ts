import { createClient, type AuthError } from '@supabase/supabase-js';
import WebSocket from 'ws';
import { CloudError, CloudUnavailableError, TooManyAttemptsError } from '../errors';
import { createCloudClient, wrap } from './SupabaseCloud';

/** What a password check against the gym owner's cloud account means for the desktop sign-in. */
export type OwnerSignIn = 'owner' | 'not-owner' | 'bad-login';

/** What a code check means for the desktop password reset. */
export type OwnerCheck = 'owner' | 'not-owner' | 'bad-code';

/**
 * The gym owner's account in the gym's Supabase project, which is also the desktop sign-in (the owner is the one who
 * uses the desktop). Container wires the Supabase one; tests use a fake.
 *
 * Every method throws CloudUnavailableError when Supabase cannot be reached, so the desktop can tell "no internet"
 * (sign in with the password this computer last confirmed) from "wrong password" (refuse).
 */
export interface IOwnerVerifier {
  /** 'owner' only when the password is right AND the account is an active owner. Staff and members get 'not-owner'. */
  signIn(email: string, password: string): Promise<OwnerSignIn>;
  sendCode(email: string): Promise<void>;
  /**
   * Forgot password: when the emailed code is right and the account is an active owner, sets the owner's new cloud
   * password (the same password the owner's phone uses) and answers 'owner'. Otherwise nothing changes.
   */
  resetPassword(email: string, code: string, newPassword: string): Promise<OwnerCheck>;
}

/** Only the project URL and the anon key: both are public and built into the installer. */
export interface AuthKeys {
  url: string;
  anonKey: string;
}

/** A sign-in that takes longer than this counts as "no internet", so a weak connection does not hang the screen. */
const SIGN_IN_TIMEOUT_MS = 6_000;

export class SupabaseOwnerVerifier implements IOwnerVerifier {
  constructor(
    private readonly keys: AuthKeys,
    private readonly timeoutMs = SIGN_IN_TIMEOUT_MS,
  ) {}

  /** The time limit covers both steps together: the password and the owner role. */
  signIn(email: string, password: string): Promise<OwnerSignIn> {
    return withTimeout(this.checkSignIn(email, password), this.timeoutMs);
  }

  private async checkSignIn(email: string, password: string): Promise<OwnerSignIn> {
    const client = createCloudClient(this.keys);
    let result;
    try {
      result = await client.auth.signInWithPassword({ email, password });
    } catch (err) {
      throw wrap(err);
    }
    if (result.error || !result.data.session || !result.data.user) {
      if (result.error) refuseIfNotAboutPassword(result.error);
      return 'bad-login';
    }
    // The session is used only to read the role and is then dropped. It is never signed out: a global sign-out would
    // also end the owner's sign-in on the phone.
    return (await this.isActiveOwner(result.data.session.access_token, result.data.user.id)) ? 'owner' : 'not-owner';
  }

  async sendCode(email: string): Promise<void> {
    const client = createCloudClient(this.keys);
    let result;
    try {
      result = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    } catch (err) {
      throw wrap(err);
    }
    const error = result.error;
    if (!error) return;
    if (error.status === 429 || /rate.?limit/i.test(`${error.code ?? ''} ${error.message}`)) {
      throw new CloudError('Too many codes were asked for. Wait a minute and try again.');
    }
    // Any other refusal (such as an unknown address) is not shown: the screen gives the same answer either way.
    if (isUnavailable(error)) throw new CloudUnavailableError();
  }

  async resetPassword(email: string, code: string, newPassword: string): Promise<OwnerCheck> {
    const client = createCloudClient(this.keys);
    let result;
    try {
      result = await client.auth.verifyOtp({ email, token: code, type: 'email' });
    } catch (err) {
      throw wrap(err);
    }
    if (result.error || !result.data.session || !result.data.user) {
      if (result.error && isUnavailable(result.error)) throw new CloudUnavailableError();
      return 'bad-code';
    }
    if (!(await this.isActiveOwner(result.data.session.access_token, result.data.user.id))) return 'not-owner';

    // Same as "Create Password" on the phone: the code's session sets the new password. It is not signed out
    // afterwards, for the same reason as above.
    let update;
    try {
      update = await client.auth.updateUser({ password: newPassword });
    } catch (err) {
      throw wrap(err);
    }
    if (update.error) {
      if (isUnavailable(update.error)) throw new CloudUnavailableError();
      throw new CloudError(`The new password was not accepted: ${update.error.message}`);
    }
    return 'owner';
  }

  /** Reads the profile as that person (RLS lets everyone read their own row). */
  private async isActiveOwner(accessToken: string, userId: string): Promise<boolean> {
    const asUser = createClient(this.keys.url, this.keys.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      realtime: { transport: WebSocket as never },
    });
    let profile;
    try {
      profile = await asUser.from('profiles').select('role, is_active').eq('id', userId).maybeSingle();
    } catch (err) {
      throw wrap(err);
    }
    if (profile.error) throw wrap(profile.error);
    const row = profile.data as { role?: string; is_active?: boolean } | null;
    return row?.role === 'owner' && row.is_active === true;
  }
}

function isUnavailable(error: Pick<AuthError, 'message' | 'status'>): boolean {
  return /fetch|network|timed out/i.test(error.message) || (error.status ?? 0) >= 500;
}

/**
 * A refused sign-in that is not about the password. Too many tries is reported as such: treating it as "no internet"
 * would let the desktop fall back to its saved password and skip Supabase's own limit.
 */
function refuseIfNotAboutPassword(error: Pick<AuthError, 'message' | 'status' | 'code'>): void {
  if (error.status === 429 || /rate.?limit/i.test(`${error.code ?? ''} ${error.message}`)) {
    throw new TooManyAttemptsError('Too many sign-in attempts. Wait a few minutes and try again.');
  }
  if (isUnavailable(error)) throw new CloudUnavailableError();
}

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new CloudUnavailableError()), ms);
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err: unknown) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}
