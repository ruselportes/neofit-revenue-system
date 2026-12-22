import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { SupabaseOwnerVerifier } from '../src/cloud/OwnerVerifier';
import { CloudUnavailableError, TooManyAttemptsError } from '../src/errors';

/** A tiny stand-in for the Supabase sign-in and profiles endpoints. */
async function fakeSupabase(handle: (req: IncomingMessage, res: ServerResponse) => void): Promise<{ url: string; server: Server }> {
  const server = createServer(handle);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, server };
}

const session = (id: string) => ({
  access_token: 'token', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: 'refresh', user: { id, aud: 'authenticated', role: 'authenticated', email: 'owner@neofit.test', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
});

/** Signs in anyone with the password "right"; the profile row decides the role. */
const accounts = (profile: { role: string; is_active: boolean } | null) => (req: IncomingMessage, res: ServerResponse) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    res.setHeader('content-type', 'application/json');
    if (req.url?.startsWith('/auth/v1/token')) {
      if (JSON.parse(body).password !== 'right') {
        res.statusCode = 400;
        return res.end(JSON.stringify({ error: 'invalid_grant', error_description: 'Invalid login credentials', code: 'invalid_credentials' }));
      }
      return res.end(JSON.stringify(session('u1')));
    }
    if (req.url?.startsWith('/rest/v1/profiles')) return res.end(JSON.stringify(profile));
    res.statusCode = 404;
    res.end('{}');
  });
};

describe('SupabaseOwnerVerifier.signIn', () => {
  let server: Server | undefined;
  afterEach(() => new Promise<void>((r) => (server ? server.close(() => r()) : r())));

  const verifier = async (handle: (req: IncomingMessage, res: ServerResponse) => void, timeoutMs?: number) => {
    const fake = await fakeSupabase(handle);
    server = fake.server;
    return new SupabaseOwnerVerifier({ url: fake.url, anonKey: 'anon' }, timeoutMs);
  };

  it('answers owner only for an active owner', async () => {
    expect(await (await verifier(accounts({ role: 'owner', is_active: true }))).signIn('owner@neofit.test', 'right')).toBe('owner');
  });

  it('answers not-owner for staff, members (no profile) and a disabled owner', async () => {
    for (const profile of [{ role: 'staff', is_active: true }, null, { role: 'owner', is_active: false }]) {
      const v = await verifier(accounts(profile));
      expect(await v.signIn('owner@neofit.test', 'right')).toBe('not-owner');
      await new Promise<void>((r) => server!.close(() => r()));
      server = undefined;
    }
  });

  it('answers bad-login for a wrong password', async () => {
    expect(await (await verifier(accounts({ role: 'owner', is_active: true }))).signIn('owner@neofit.test', 'wrong')).toBe('bad-login');
  });

  it('reports Supabase’s own limit as too many attempts, not as "no internet"', async () => {
    const v = await verifier((_req, res) => {
      res.statusCode = 429;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ error: 'over_request_rate_limit', msg: 'Request rate limit reached', code: 'over_request_rate_limit' }));
    });
    await expect(v.signIn('owner@neofit.test', 'right')).rejects.toBeInstanceOf(TooManyAttemptsError);
  });

  it('treats a server error, a slow answer and no connection as "no internet"', async () => {
    const broken = await verifier((_req, res) => {
      res.statusCode = 503;
      res.end('{}');
    });
    await expect(broken.signIn('owner@neofit.test', 'right')).rejects.toBeInstanceOf(CloudUnavailableError);
    await new Promise<void>((r) => server!.close(() => r()));

    const slow = await verifier(() => undefined, 200); // never answers
    await expect(slow.signIn('owner@neofit.test', 'right')).rejects.toBeInstanceOf(CloudUnavailableError);
    server!.closeAllConnections();

    const nobody = new SupabaseOwnerVerifier({ url: 'http://127.0.0.1:1', anonKey: 'anon' });
    await expect(nobody.signIn('owner@neofit.test', 'right')).rejects.toBeInstanceOf(CloudUnavailableError);
  });

  it('counts the owner check in the time limit too', async () => {
    const answer = accounts({ role: 'owner', is_active: true });
    // The password is answered, the profile never is.
    const v = await verifier((req, res) => (req.url?.startsWith('/rest/') ? undefined : answer(req, res)), 300);
    await expect(v.signIn('owner@neofit.test', 'right')).rejects.toBeInstanceOf(CloudUnavailableError);
    server!.closeAllConnections();
  });
});
