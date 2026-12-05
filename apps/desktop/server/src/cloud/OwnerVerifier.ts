import { createClient } from '@supabase/supabase-js';
import WebSocket from 'ws';
import { CloudError, CloudUnavailableError } from '../errors';
import { createCloudClient, wrap } from './SupabaseCloud';

/** What the result of a code check means for the desktop password reset. */
export type OwnerCheck = 'owner' | 'not-owner' | 'bad-code';

/**
 * Proves that the person at the desktop is the gym owner, by an emailed code from the gym's Supabase project.
 * Used by the desktop "Forgot password? Email me a code" reset (Container wires the Supabase one; tests use a fake).
 */
export interface IOwnerVerifier {
  sendCode(email: string): Promise<void>;
  /** 'owner' only when the code is right AND the account is an active owner. Staff and members get 'not-owner'. */
  verifyOwner(email: string, code: string): Promise<OwnerCheck>;
}

/** Only the project URL and the anon key: both are public and built into the installer. */
export interface AuthKeys {
  url: string;
  anonKey: string;
}

export class SupabaseOwnerVerifier implements IOwnerVerifier {
  constructor(private readonly keys: AuthKeys) {}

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
    if (/fetch|network|timed out/i.test(error.message) || (error.status ?? 0) >= 500) throw new CloudUnavailableError();
  }

  async verifyOwner(email: string, code: string): Promise<OwnerCheck> {
    const client = createCloudClient(this.keys);
    let result;
    try {
      result = await client.auth.verifyOtp({ email, token: code, type: 'email' });
    } catch (err) {
      throw wrap(err);
    }
    if (result.error || !result.data.session || !result.data.user) {
      if (result.error && (/fetch|network|timed out/i.test(result.error.message) || (result.error.status ?? 0) >= 500)) {
        throw new CloudUnavailableError();
      }
      return 'bad-code';
    }

    // Read the profile as that person (RLS lets everyone read their own row). The session is used only for this one
    // read and is then dropped: it is never saved, and it is not signed out, because a global sign-out would also end
    // the owner's phone sign-in. The owner's cloud password is not changed.
    const asUser = createClient(this.keys.url, this.keys.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${result.data.session.access_token}` } },
      realtime: { transport: WebSocket as never },
    });
    let profile;
    try {
      profile = await asUser.from('profiles').select('role, is_active').eq('id', result.data.user.id).maybeSingle();
    } catch (err) {
      throw wrap(err);
    }
    if (profile.error) throw wrap(profile.error);
    const row = profile.data as { role?: string; is_active?: boolean } | null;
    return row?.role === 'owner' && row.is_active === true ? 'owner' : 'not-owner';
  }
}
