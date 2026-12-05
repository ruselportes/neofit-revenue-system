import { afterEach, describe, expect, it } from 'vitest';
import type { IOwnerVerifier, OwnerCheck } from '../src/cloud/OwnerVerifier';
import { ADMIN, TestServer } from './helpers';

/** Stands in for Supabase: the code 12345678 is right; who the address belongs to is set per test. */
class FakeVerifier implements IOwnerVerifier {
  sent: string[] = [];
  accounts = new Map<string, 'owner' | 'staff' | 'member' | 'disabled-owner'>([['owner@gmail.com', 'owner']]);
  async sendCode(email: string): Promise<void> {
    this.sent.push(email);
  }
  async verifyOwner(email: string, code: string): Promise<OwnerCheck> {
    if (code !== '12345678' || !this.accounts.has(email)) return 'bad-code';
    return this.accounts.get(email) === 'owner' ? 'owner' : 'not-owner';
  }
}

const NEW = 'brand-new-pass-1';

describe('forgot password: emailed code to the owner', () => {
  let api: TestServer;
  afterEach(() => api.stop());

  const start = async (verifier?: FakeVerifier) => (api = await TestServer.start(verifier ? { ownerVerifier: verifier } : {}));

  it('emails a code, then the owner sets a new password and is signed in to the administrator account', async () => {
    const v = new FakeVerifier();
    await start(v);
    const old = await api.login();

    expect((await api.request('POST', '/api/email-reset/request', { email: ' Owner@Gmail.com ' })).status).toBe(204);
    expect(v.sent).toEqual(['owner@gmail.com']);

    const res = await api.request('POST', '/api/email-reset/verify', { email: 'owner@gmail.com', code: '1234 5678', newPassword: NEW });
    expect(res.status).toBe(200);
    // The desktop account keeps its own email: the screen shows it so the admin knows what to sign in with.
    expect(res.body.email).toBe(ADMIN.email);
    expect(res.body.token).toBeTruthy();

    // The new password works, the old one does not, and the earlier login has ended.
    expect((await api.request('POST', '/api/login', { email: ADMIN.email, password: NEW })).status).toBe(200);
    expect((await api.request('POST', '/api/login', { email: ADMIN.email, password: ADMIN.password })).status).toBe(401);
    expect((await api.request('GET', '/api/session', undefined, old)).status).toBe(401);
  });

  it('refuses staff, members and a disabled owner, even with a right code', async () => {
    const v = new FakeVerifier();
    v.accounts.set('staff@gmail.com', 'staff');
    v.accounts.set('member@gmail.com', 'member');
    v.accounts.set('old@gmail.com', 'disabled-owner');
    await start(v);
    for (const email of ['staff@gmail.com', 'member@gmail.com', 'old@gmail.com']) {
      const res = await api.request('POST', '/api/email-reset/verify', { email, code: '12345678', newPassword: NEW });
      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/Only the gym owner/);
    }
    expect((await api.request('POST', '/api/login', { email: ADMIN.email, password: ADMIN.password })).status).toBe(200);
  });

  it('refuses a wrong code, and locks after five wrong codes', async () => {
    await start(new FakeVerifier());
    const wrong = () => api.request('POST', '/api/email-reset/verify', { email: 'owner@gmail.com', code: '00000000', newPassword: NEW });
    for (let i = 0; i < 5; i++) expect((await wrong()).body.error).toMatch(/wrong or has expired/);
    const locked = await api.request('POST', '/api/email-reset/verify', { email: 'owner@gmail.com', code: '12345678', newPassword: NEW });
    expect(locked.body.error).toMatch(/Too many wrong codes/);
  });

  it('checks the input', async () => {
    await start(new FakeVerifier());
    expect((await api.request('POST', '/api/email-reset/request', { email: 'nope' })).status).toBe(400);
    expect((await api.request('POST', '/api/email-reset/verify', { email: 'owner@gmail.com', code: '123', newPassword: NEW })).status).toBe(400);
    expect((await api.request('POST', '/api/email-reset/verify', { email: 'owner@gmail.com', code: '12345678', newPassword: 'short' })).status).toBe(400);
  });

  it('says it needs the installed app when there are no cloud keys', async () => {
    await start();
    const res = await api.request('POST', '/api/email-reset/request', { email: 'owner@gmail.com' });
    expect(res.status).toBe(503);
    expect(res.body.error).toMatch(/recovery key/);
  });
});
