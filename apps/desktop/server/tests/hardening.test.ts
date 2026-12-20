import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ADMIN, TestServer } from './helpers';

/** Bugs found by a code audit of the desktop API: duplicate renewals, receipt numbers, sign-in guessing and photo-heavy lists. */
describe('hardening', () => {
  let api: TestServer;
  let token: string;
  let n = 0;
  beforeAll(async () => {
    api = await TestServer.start(); // the clock is fixed at 2026-11-04
    token = await api.login();
  });
  afterAll(() => api.stop());

  const member = (over: object = {}) => ({
    name: 'Rose Garcia',
    contact: '09171234567',
    email: `hardening-${++n}@example.com`,
    plan: 'Regular Plan - Monthly (No Treadmill)',
    ...over,
  });
  const add = async (over: object = {}) => (await api.request('POST', '/api/members', member(over), token)).body;

  describe('renewing the same member twice (double click, retry, two windows)', () => {
    it('lets exactly one of 20 identical renewals through', async () => {
      const { member: m } = await add();
      expect(m.expiryDate).toBe('2026-12-03');
      const results = await Promise.all(
        Array.from({ length: 20 }, () => api.request('POST', `/api/members/${m.id}/renew`, { expectedExpiry: m.expiryDate }, token)),
      );
      expect(results.filter((r) => r.status === 201)).toHaveLength(1);
      expect(results.filter((r) => r.status === 409)).toHaveLength(19);
      const payments = (await api.request('GET', `/api/members/${m.id}/payments`, undefined, token)).body;
      expect(payments).toHaveLength(2); // the first payment and one renewal
      const after = (await api.request('GET', `/api/members/${m.id}`, undefined, token)).body;
      expect(after.expiryDate).toBe('2027-01-03'); // one extra month, not twenty
    });

    it('refuses a renewal made from an out-of-date screen, with a clear message', async () => {
      const { member: m } = await add();
      const res = await api.request('POST', `/api/members/${m.id}/renew`, { expectedExpiry: '2026-11-01' }, token);
      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/renewed|changed|open/i);
    });

    it('still renews when the request does not say what it expects', async () => {
      const { member: m } = await add();
      const res = await api.request('POST', `/api/members/${m.id}/renew`, {}, token);
      expect(res.status).toBe(201);
    });
  });

  describe('receipt numbers', () => {
    it('never repeats a number after a member with an earlier receipt is deleted', async () => {
      const a = (await add()).member;
      const b = (await add()).member;
      const before = (await api.request('GET', `/api/members/${b.id}/payments`, undefined, token)).body;
      expect(before).toHaveLength(1);
      expect((await api.request('DELETE', `/api/members/${a.id}`, undefined, token)).status).toBe(204);
      const renewed = await api.request('POST', `/api/members/${b.id}/renew`, {}, token);
      expect(renewed.status).toBe(201); // used to be a 500: UNIQUE constraint failed: member_payments.receipt_no
      const receipts = (await api.request('GET', `/api/members/${b.id}/payments`, undefined, token)).body.map((p: { receiptNo: string }) => p.receiptNo);
      expect(new Set(receipts).size).toBe(receipts.length);
    });
  });

  describe('members list with photos', () => {
    const photo = (chars: number) => `data:image/jpeg;base64,${'A'.repeat(chars)}`;

    it('leaves a large photo out of the list, but marks it and serves it for one member', async () => {
      const big = photo(400_000);
      const created = (await add({ photo: big })).member;
      const list = (await api.request('GET', '/api/members', undefined, token)).body as Array<{ id: number; photo: string | null; hasPhoto: boolean }>;
      const row = list.find((m) => m.id === created.id)!;
      expect(row.photo).toBeNull();
      expect(row.hasPhoto).toBe(true);
      const one = (await api.request('GET', `/api/members/${created.id}`, undefined, token)).body;
      expect(one.photo).toBe(big);
    });

    it('keeps a small photo in the list for the row picture', async () => {
      const small = photo(2_000);
      const created = (await add({ photo: small })).member;
      const list = (await api.request('GET', '/api/members', undefined, token)).body as Array<{ id: number; photo: string | null; hasPhoto: boolean }>;
      const row = list.find((m) => m.id === created.id)!;
      expect(row.photo).toBe(small);
      expect(row.hasPhoto).toBe(true);
    });

    it('marks a member without a photo', async () => {
      const created = (await add()).member;
      const list = (await api.request('GET', '/api/members', undefined, token)).body as Array<{ id: number; hasPhoto: boolean }>;
      expect(list.find((m) => m.id === created.id)!.hasPhoto).toBe(false);
    });

    it('still counts members for the summary', async () => {
      const res = await api.request('GET', '/api/members/summary', undefined, token);
      expect(res.status).toBe(200);
      expect(res.body.total).toBeGreaterThan(0);
    });
  });
});

describe('sign-in guessing', () => {
  const wrong = (api: TestServer, email = ADMIN.email) => api.request('POST', '/api/login', { email, password: 'not-the-password' });
  const right = (api: TestServer) => api.request('POST', '/api/login', ADMIN);

  it('locks an email after 8 wrong passwords, even for the right password, with a 429', async () => {
    const api = await TestServer.start();
    try {
      for (let i = 0; i < 8; i += 1) expect((await wrong(api)).status).toBe(401);
      const locked = await right(api);
      expect(locked.status).toBe(429);
      expect(locked.body.error).toMatch(/too many/i);
    } finally {
      await api.stop();
    }
  });

  it('opens again after the lock time', async () => {
    const api = await TestServer.start();
    try {
      for (let i = 0; i < 8; i += 1) await wrong(api);
      expect((await right(api)).status).toBe(429);
      api.clock.date = new Date(api.clock.date.getTime() + 6 * 60 * 1000);
      expect((await right(api)).status).toBe(200);
    } finally {
      await api.stop();
    }
  });

  it('forgets the wrong passwords after a correct sign-in', async () => {
    const api = await TestServer.start();
    try {
      for (let i = 0; i < 6; i += 1) await wrong(api);
      expect((await right(api)).status).toBe(200);
      for (let i = 0; i < 6; i += 1) expect((await wrong(api)).status).toBe(401);
      expect((await right(api)).status).toBe(200);
    } finally {
      await api.stop();
    }
  });

  it('keeps one email locked without locking the administrator', async () => {
    const api = await TestServer.start();
    try {
      for (let i = 0; i < 9; i += 1) await wrong(api, 'someone.else@example.com');
      expect((await wrong(api, 'someone.else@example.com')).status).toBe(429);
      expect((await right(api)).status).toBe(200);
    } finally {
      await api.stop();
    }
  });

  it('refuses a flood of wrong passwords from many emails without hashing each one', async () => {
    const api = await TestServer.start();
    try {
      const results = [];
      for (let i = 0; i < 80; i += 1) results.push((await wrong(api, `bot-${i}@example.com`)).status);
      expect(results.filter((s) => s === 429).length).toBeGreaterThan(0);
    } finally {
      await api.stop();
    }
  });
});
