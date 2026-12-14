import { isAuthRetryableFetchError, type AuthError as SupabaseAuthError, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { MemberRepository, ProfileRepository } from '../cloud/repositories';
import type { MemberAccount, Profile } from '../cloud/types';
import { cleanCode, isCompleteCode } from '../memberCode';
import { parseAuthUrl } from './authLinks';

export type AuthState =
  | { kind: 'loading' }
  | { kind: 'signedOut' }
  /** needsPassword: a staff member or the owner signed in with an email code and must create a password first. */
  | { kind: 'staff'; profile: Profile; needsPassword?: boolean }
  /** needsPassword: the member must create a password before using the app (first time, or after an email code). */
  | { kind: 'member'; account: MemberAccount; needsPassword?: boolean };

/** A sign-in problem the user can understand; the message is shown as is. */
export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

/** Where the last known identity is kept between app launches (Secure Store on the phone). */
export interface IdentityCache {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

const IDENTITY_KEY = 'neofit_last_identity';
/** Holds the user id of someone who signed in with a code and has not saved the new password yet. */
const PASSWORD_PENDING_KEY = 'neofit_password_pending';
const CONNECTION = 'Cannot reach the server. Check your connection and try again.';

type Identity = { userId: string; state: Extract<AuthState, { kind: 'staff' | 'member' }> };
type Listener = (state: AuthState) => void;

/**
 * Who is signed in, and as what (SDD Section 4.1). Staff and owners have a profile; members have
 * only a member account. A disabled account is signed out at once.
 *
 * The sign-in itself is kept by the Supabase client in Secure Store, so it survives the app being closed. What this
 * class adds is that a bad moment at launch (no signal yet, a slow network) does not look like a sign-out: the last
 * known identity opens the app, and the person is signed out only on a definite answer (disabled account, no access,
 * or the saved login refused).
 */
export class AuthService {
  private state: AuthState = { kind: 'loading' };
  private offline = false;
  private readonly listeners = new Set<Listener>();

  constructor(
    private readonly client: SupabaseClient,
    private readonly profiles: ProfileRepository,
    private readonly members: MemberRepository,
    private readonly redirectUrl?: string,
    private readonly cache?: IdentityCache,
  ) {}

  current(): AuthState {
    return this.state;
  }

  /** True while the app is open on the last known identity because the server could not be reached. */
  isOffline(): boolean {
    return this.offline;
  }

  /** Calls the listener now and after every change. Returns a function that stops it. */
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  /** Restores the saved session when the app opens. */
  async start(): Promise<void> {
    // Only record a sign-out here: calling the database from inside this callback can deadlock the client.
    this.client.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') void this.forget();
    });
    await this.restore();
  }

  /**
   * Checks the saved sign-in again. Called when the app comes back to the foreground and when the connection returns,
   * so a person who was let in on the last known identity is confirmed (or refused) as soon as the server answers.
   */
  async revalidate(): Promise<void> {
    if (this.state.kind === 'staff' || this.state.kind === 'member') await this.restore();
  }

  async signIn(email: string, password: string): Promise<void> {
    const { data, error } = await this.client.auth.signInWithPassword({ email: email.trim(), password });
    if (error || !data.user) throw new AuthError(error?.message === 'Invalid login credentials' ? 'Wrong email or password.' : (error?.message ?? 'Could not sign in.'));
    await this.resolve(data.user, 'staff');
  }

  /**
   * The everyday sign-in on the first screen. A wrong password and an unknown address give the same message, so the
   * screen does not reveal who is a member. This screen opens first, so a staff member or the owner may type their
   * password here too: the password is right, so they go to their own screens. (They may also use the email code, as a
   * new account or after forgetting the password: it always leads to creating a new password first.)
   */
  async signInMember(email: string, password: string): Promise<void> {
    let result;
    try {
      result = await this.client.auth.signInWithPassword({ email: email.trim(), password });
    } catch {
      throw new AuthError(CONNECTION);
    }
    const { data, error } = result;
    if (error || !data.user) {
      if (error && this.couldBeTemporary(error)) throw new AuthError(CONNECTION);
      if (error?.status === 429) throw new AuthError('Too many tries. Wait a minute and try again.');
      throw new AuthError('Wrong email or password.');
    }
    // The password just worked, so there is nothing left to create.
    await this.cache?.removeItem(PASSWORD_PENDING_KEY).catch(() => undefined);
    await this.resolve(data.user, undefined, false);
  }

  /** Saves the password created after signing in with a code (member, staff or owner), and lets them into the app. */
  async setNewPassword(newPassword: string): Promise<void> {
    const state = this.state;
    if (state.kind !== 'member' && state.kind !== 'staff') throw new AuthError('Sign in first.');
    const userId = await this.savePassword(newPassword);
    await this.cache?.removeItem(PASSWORD_PENDING_KEY).catch(() => undefined);
    await this.confirm(userId, { ...state, needsPassword: false });
  }

  /** A signed-in member changes the password. The current one is checked first, so a phone left open is not enough. */
  async changeMemberPassword(currentPassword: string, newPassword: string): Promise<void> {
    this.checkLength(newPassword);
    const { data } = await this.client.auth.getSession();
    const email = data.session?.user.email;
    if (!email) throw new AuthError(CONNECTION);
    const { error } = await this.client.auth.signInWithPassword({ email, password: currentPassword });
    if (error) throw new AuthError(this.couldBeTemporary(error) ? CONNECTION : 'Your current password is wrong.');
    await this.savePassword(newPassword);
  }

  /**
   * First step of a member changing their own sign-in email: the password is checked, then the server emails a code to
   * the new address (and, when "secure email change" is on in Supabase, one to the current address too).
   */
  async requestEmailChange(currentPassword: string, newEmail: string): Promise<void> {
    const address = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) throw new AuthError('Enter a valid email address.');
    const { data } = await this.client.auth.getSession();
    const email = data.session?.user.email;
    if (!email) throw new AuthError(CONNECTION);
    if (email.toLowerCase() === address) throw new AuthError('That is already your email address.');
    const check = await this.client.auth.signInWithPassword({ email, password: currentPassword });
    if (check.error) throw new AuthError(this.couldBeTemporary(check.error) ? CONNECTION : 'Your current password is wrong.');
    const { error } = await this.client.auth.updateUser({ email: address });
    if (!error) return;
    if (error.code === 'email_exists' || /already been registered/i.test(error.message)) throw new AuthError('That email address is already used by another account.');
    if (error.status === 429 || /rate_limit/i.test(error.code ?? '')) throw new AuthError('Too many codes were asked for. Wait a minute and try again.');
    throw new AuthError(this.couldBeTemporary(error) ? CONNECTION : error.message);
  }

  /**
   * Second step: the code from the new address and, if one was sent, the one from the current address. Either may be
   * given first. A code works once, so the answer says which one is still needed and the accepted one is not sent again.
   */
  async confirmEmailChange(newEmail: string, newCode: string, currentCode = ''): Promise<'changed' | 'need-new' | 'need-current'> {
    const address = newEmail.trim().toLowerCase();
    const { data } = await this.client.auth.getSession();
    const current = data.session?.user.email;
    if (!current) throw new AuthError(CONNECTION);

    const checks: Array<{ kind: 'new' | 'current'; email: string; token: string }> = [];
    if (cleanCode(currentCode) !== '') checks.push({ kind: 'current', email: current, token: cleanCode(currentCode) });
    if (cleanCode(newCode) !== '') checks.push({ kind: 'new', email: address, token: cleanCode(newCode) });
    if (checks.length === 0 || checks.some((check) => !isCompleteCode(check.token))) throw new AuthError('Enter the full code from the email.');

    const accepted: Array<'new' | 'current'> = [];
    for (const { kind, email, token } of checks) {
      const { error } = await this.client.auth.verifyOtp({ email, token, type: 'email_change' });
      // The server may already have made the change, even when it says no to a code sent twice.
      const user = await this.client.auth.getUser();
      if (user.data.user?.email?.toLowerCase() === address) {
        await this.refresh();
        return 'changed';
      }
      if (!error) accepted.push(kind);
      else if (this.couldBeTemporary(error)) throw new AuthError(/database/i.test(error.message) ? 'That email address cannot be used. Ask at the front desk.' : CONNECTION);
    }
    if (accepted.length === 0) throw new AuthError('That code is wrong or has expired. Ask for new codes.');
    return accepted.includes('new') ? 'need-current' : 'need-new';
  }

  /**
   * Emails a one-time sign-in code (the Supabase email template decides what the message holds). The answer is the same
   * whether or not the address was invited, so nobody can use this screen to find out who is a member.
   * `emailRedirectTo` only matters while the template still has a link, so an old template keeps working.
   */
  async requestMemberCode(email: string): Promise<void> {
    const { error } = await this.client.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: false, emailRedirectTo: this.redirectUrl },
    });
    if (error && /network|fetch|timeout/i.test(error.message)) throw new AuthError('Cannot reach the server. Check your connection and try again.');
    // A rate limit says nothing about who is a member, so it is shown: otherwise "a code is on its way" would be a lie.
    if (error && (error.status === 429 || /rate_limit/i.test(error.code ?? ''))) throw new AuthError('Too many codes were asked for. Wait a minute and try again.');
  }

  /**
   * Signs in with the code from the email. A wrong or expired code is one clear message; a connection problem is
   * another, so the person knows whether to retype or to wait. Members and staff both use it: a new staff account added
   * by the owner gets a code the same way, and so does anyone who forgot the password. Either way a new password must be
   * created next, so the code never replaces the password for longer than that one step.
   */
  async verifyMemberCode(email: string, code: string): Promise<void> {
    const token = cleanCode(code);
    if (!isCompleteCode(token)) throw new AuthError('Enter the full code from the email.');
    const connection = new AuthError(CONNECTION);

    let result;
    try {
      result = await this.client.auth.verifyOtp({ email: email.trim(), token, type: 'email' });
    } catch {
      throw connection;
    }
    const { data, error } = result;
    if (error || !data.user) {
      if (error && this.couldBeTemporary(error)) throw connection;
      throw new AuthError('That code is wrong or has expired. Ask for a new one.');
    }
    // A code means "first time" or "forgot my password": either way a new password is created next. Noted on the phone
    // first, so closing the app does not skip that step.
    await this.cache?.setItem(PASSWORD_PENDING_KEY, data.user.id).catch(() => undefined);
    await this.resolve(data.user, undefined, true);
  }

  /** Called with the address of an opened sign-in link. Returns false if it is not a sign-in link. */
  async handleUrl(url: string): Promise<boolean> {
    const tokens = parseAuthUrl(url);
    if (!tokens) return false;
    const { data, error } = await this.client.auth.setSession({ access_token: tokens.accessToken, refresh_token: tokens.refreshToken });
    if (error || !data.user) throw new AuthError('This sign-in link has expired. Ask for a new one.');
    await this.resolve(data.user, 'member');
    return true;
  }

  async signOut(): Promise<void> {
    await this.client.auth.signOut().catch(() => undefined);
    await this.forget();
  }

  async changePassword(newPassword: string): Promise<void> {
    this.checkLength(newPassword);
    const { error } = await this.client.auth.updateUser({ password: newPassword });
    if (error) throw new AuthError(error.message);
  }

  /** Reloads the signed-in person's profile or membership, for example after editing the name. */
  async refresh(): Promise<void> {
    const { data } = await this.client.auth.getUser();
    if (data.user) await this.resolve(data.user);
  }

  // ---- inside ----

  private checkLength(password: string): void {
    if (password.length < 8) throw new AuthError('The new password must be at least 8 characters.');
  }

  /** Writes the password and marks the account as having one. Returns the user id. */
  private async savePassword(password: string): Promise<string> {
    this.checkLength(password);
    const data = { has_password: true };
    let result = await this.client.auth.updateUser({ password, data });
    // "Same as the old password" is fine: that is the password they want. Only the mark still has to be saved.
    if (result.error?.code === 'same_password') result = await this.client.auth.updateUser({ data });
    const { error } = result;
    // The server's own password rules (length, characters) are set in the Supabase dashboard.
    if (error?.code === 'weak_password') throw new AuthError('Choose a stronger password: use more characters, with letters and numbers.');
    if (error) throw new AuthError(this.couldBeTemporary(error) ? CONNECTION : error.message);
    if (!result.data.user) throw new AuthError(CONNECTION);
    return result.data.user.id;
  }

  private async needsPassword(user: User): Promise<boolean> {
    if (user.user_metadata?.has_password !== true) return true;
    return this.codePending(user);
  }

  /**
   * True if this person signed in with a code and has not saved a new password yet. For staff and the owner this is
   * the only test: their accounts were made with a password and do not carry the has_password mark.
   */
  private async codePending(user: User): Promise<boolean> {
    const pending = await this.cache?.getItem(PASSWORD_PENDING_KEY).catch(() => null);
    return pending === user.id;
  }

  /** Looks at the saved session and decides: signed in, signed out, or "cannot tell yet" (then the last identity is used). */
  private async restore(): Promise<void> {
    const { data, error } = await this.client.auth.getSession();

    if (!data.session) {
      // No usable session. If the server just could not be reached to renew it, the login is still saved: stay in.
      if (error && this.couldBeTemporary(error)) return this.useLastIdentity();
      return this.forget();
    }

    try {
      await this.resolve(data.session.user);
    } catch (err) {
      // Only our own refusals (disabled account, no access) end the sign-in. Anything else, such as no signal or a
      // slow server, says nothing about the account, so the last known identity is used and checked again later.
      if (err instanceof AuthError) return this.forget();
      return this.useLastIdentity();
    }
  }

  private async resolve(user: User, expected?: 'staff' | 'member', needsPassword?: boolean): Promise<void> {
    const userId = user.id;
    const profile = await this.profiles.get(userId);
    if (profile) {
      if (!profile.isActive) {
        await this.signOut();
        throw new AuthError('This account has been disabled. Please contact the owner.');
      }
      if (expected === 'member') {
        await this.signOut();
        throw new AuthError('Staff sign in with their email and password.');
      }
      return this.confirm(userId, { kind: 'staff', profile, needsPassword: needsPassword ?? (await this.codePending(user)) });
    }

    const account = await this.members.accountForUser(userId);
    if (account) return this.confirm(userId, { kind: 'member', account, needsPassword: needsPassword ?? (await this.needsPassword(user)) });

    await this.signOut();
    throw new AuthError('This account does not have access to the app.');
  }

  /** The server answered and the person is who we thought: remember them for the next launch. */
  private async confirm(userId: string, state: Identity['state']): Promise<void> {
    this.offline = false;
    this.set(state);
    await this.cache?.setItem(IDENTITY_KEY, JSON.stringify({ userId, state } satisfies Identity)).catch(() => undefined);
  }

  /** The server could not be reached: open the app on who was last signed in, if anyone. */
  private async useLastIdentity(): Promise<void> {
    const identity = await this.readIdentity();
    if (!identity) return this.set({ kind: 'signedOut' });
    this.offline = true;
    this.set(identity.state);
  }

  private async readIdentity(): Promise<Identity | null> {
    try {
      const raw = await this.cache?.getItem(IDENTITY_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Identity;
      return parsed.userId && (parsed.state?.kind === 'staff' || parsed.state?.kind === 'member') ? parsed : null;
    } catch {
      return null;
    }
  }

  private async forget(): Promise<void> {
    this.offline = false;
    await this.cache?.removeItem(IDENTITY_KEY).catch(() => undefined);
    await this.cache?.removeItem(PASSWORD_PENDING_KEY).catch(() => undefined);
    this.set({ kind: 'signedOut' });
  }

  /** A failure that says nothing about the account: no signal, a timeout, a server hiccup. */
  private couldBeTemporary(err: unknown): boolean {
    if (isAuthRetryableFetchError(err)) return true;
    const status = (err as Partial<SupabaseAuthError> | null)?.status;
    const message = err instanceof Error ? err.message : '';
    return (typeof status === 'number' && status >= 500) || /network|fetch|timeout|timed out|failed to connect/i.test(message);
  }

  private set(state: AuthState): void {
    this.state = state;
    for (const listener of this.listeners) listener(state);
  }
}
