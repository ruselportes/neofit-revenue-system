import { afterEach, describe, expect, it } from 'vitest';
import { CODE, FakeOwner, OWNER } from './fakeOwner';
import { ADMIN, TestServer } from './helpers';

const NEW = 'brand-new-pass-1';

describe('desktop sign-in with the gym owner’s cloud account', () => {
  let api: TestServer;
  let owner: FakeOwner;
  afterEach(() => api.stop());

  /** A computer with the gym's cloud keys. `oldAdmin` keeps a local account made before this change. */
  const start = async (oldAdmin = false) => {
    owner = new FakeOwner();
    api = await TestServer.start({ ownerVerifier: owner }, false);
    if (oldAdmin) {
      const hash = await api.container.auth['hasher'].hash(ADMIN.password);
      api.container.database.connection.prepare("INSERT INTO users (email, password, role) VALUES (?, ?, 'admin')").run(ADMIN.email, hash);
    }
  };
  const login = (email: string, password: string) => api.request('POST', '/api/login', { email, password });
  const admins = () => api.container.database.connection.prepare('SELECT email, owner_verified FROM users').all();

  it('signs the owner in on a new computer and keeps the login for offline use', async () => {
    await start();
    const status = await api.request('GET', '/api/setup/status');
    expect(status.body).toEqual({ needsSetup: false, ownerSignIn: true });

    const res = await login(' Owner@Neofit.test ', OWNER.password);
    expect(res.status).toBe(200);
    expect(res.body.email).toBe(OWNER.email);
    expect(res.body.saveCloudLogin).toBe(true); // nothing saved for the cloud connection yet
    expect(admins()).toEqual([{ email: OWNER.email, owner_verified: 1 }]);
    expect((await api.request('GET', '/api/members', undefined, res.body.token)).status).toBe(200);
  });

  it('refuses staff and member accounts, even with their right password', async () => {
    await start();
    for (const email of ['staff@neofit.test', 'member@neofit.test']) {
      const res = await login(email, OWNER.password);
      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/Only the gym owner/);
    }
    expect(admins()).toEqual([]);
  });

  it('refuses a wrong password, and locks after eight', async () => {
    await start();
    for (let i = 0; i < 8; i++) expect((await login(OWNER.email, 'wrong-password')).status).toBe(401);
    const locked = await login(OWNER.email, OWNER.password);
    expect(locked.status).toBe(429);
    expect(owner.signIns).toBe(8); // the locked try never reached the cloud
  });

  it('works offline with the password the cloud confirmed, and only with that one', async () => {
    await start();
    expect((await login(OWNER.email, OWNER.password)).status).toBe(200);
    owner.offline = true;
    expect((await login(OWNER.email, OWNER.password)).status).toBe(200);
    expect((await login(OWNER.email, 'wrong-password')).status).toBe(401);
  });

  it('needs the internet for the first sign-in on a computer', async () => {
    await start();
    owner.offline = true;
    const res = await login(OWNER.email, OWNER.password);
    expect(res.status).toBe(503);
    expect(res.body.error).toMatch(/first sign-in on this computer needs the internet/);
  });

  it('never lets an old local password in, even offline, until the owner signed in once', async () => {
    await start(true);
    owner.offline = true;
    expect((await login(ADMIN.email, ADMIN.password)).status).toBe(503);
    owner.offline = false;
    expect((await login(ADMIN.email, ADMIN.password)).status).toBe(401); // not a cloud account
  });

  it('turns an existing administrator account into the owner’s, keeping its data', async () => {
    await start(true);
    const id = (api.container.database.connection.prepare('SELECT id FROM users').get() as { id: number }).id;
    expect((await login(OWNER.email, OWNER.password)).status).toBe(200);
    const row = api.container.database.connection.prepare('SELECT id, email, owner_verified FROM users').all();
    expect(row).toEqual([{ id, email: OWNER.email, owner_verified: 1 }]);
  });

  it('refuses the old password after the owner changed it in the cloud, even though this computer saved it', async () => {
    await start();
    const first = await login(OWNER.email, OWNER.password);
    owner.accounts.get(OWNER.email)!.password = NEW; // changed on the phone

    expect((await login(OWNER.email, OWNER.password)).status).toBe(401);
    const res = await login(OWNER.email, NEW);
    expect(res.status).toBe(200);
    expect((await api.request('GET', '/api/session', undefined, first.body.token)).status).toBe(401); // older logins end
    owner.offline = true;
    expect((await login(OWNER.email, NEW)).status).toBe(200);
    expect((await login(OWNER.email, OWNER.password)).status).toBe(401);
  });

  it('a normal sign-in leaves other saved logins alone', async () => {
    await start();
    const first = await login(OWNER.email, OWNER.password);
    expect((await login(OWNER.email, OWNER.password)).status).toBe(200);
    expect((await api.request('GET', '/api/session', undefined, first.body.token)).status).toBe(200);
  });

  it('ends a login an older version saved for the local administrator', async () => {
    await start(true);
    const token = api.container.tokens.sign({ sub: '1', email: ADMIN.email, role: 'admin', ver: 0, rem: true });
    expect((await api.request('GET', '/api/session', undefined, token)).status).toBe(401);
    expect((await api.request('GET', '/api/members', undefined, token)).status).toBe(401);
  });

  it('refuses the local first-run setup', async () => {
    await start();
    const res = await api.request('POST', '/api/setup', { email: 'x@neofit.test', password: 'long-enough-1' });
    expect(res.status).toBe(409);
    expect(admins()).toEqual([]);
  });

  it('has no recovery key routes', async () => {
    await start();
    const token = (await login(OWNER.email, OWNER.password)).body.token as string;
    expect((await api.request('POST', '/api/reset-password', { email: OWNER.email, recoveryKey: 'X', newPassword: NEW }, token)).status).toBe(404);
    expect((await api.request('POST', '/api/recovery-key', { password: OWNER.password }, token)).status).toBe(404);
  });
});

describe('forgot password: emailed code to the owner', () => {
  let api: TestServer;
  let owner: FakeOwner;
  afterEach(() => api.stop());

  const start = async () => {
    owner = new FakeOwner();
    api = await TestServer.start({ ownerVerifier: owner }, false);
  };
  const verify = (email: string, code: string, newPassword = NEW) => api.request('POST', '/api/email-reset/verify', { email, code, newPassword });

  it('sets the owner’s new cloud password and this computer’s sign-in, and ends earlier logins', async () => {
    await start();
    const old = (await api.request('POST', '/api/login', OWNER)).body.token as string;

    expect((await api.request('POST', '/api/email-reset/request', { email: ' Owner@Neofit.test ' })).status).toBe(204);
    expect(owner.sent).toEqual([OWNER.email]);

    const res = await verify(OWNER.email, '1234 5678');
    expect(res.status).toBe(200);
    expect(res.body.email).toBe(OWNER.email);
    expect(res.body.saveCloudLogin).toBe(true);
    expect(owner.accounts.get(OWNER.email)!.password).toBe(NEW); // the phone uses it too

    expect((await api.request('GET', '/api/session', undefined, old)).status).toBe(401);
    owner.offline = true;
    expect((await api.request('POST', '/api/login', { email: OWNER.email, password: NEW })).status).toBe(200);
  });

  it('works on a computer the owner never signed in on', async () => {
    await start();
    expect((await verify(OWNER.email, CODE)).status).toBe(200);
  });

  it('refuses staff and members, even with a right code', async () => {
    await start();
    for (const email of ['staff@neofit.test', 'member@neofit.test']) {
      const res = await verify(email, CODE);
      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/Only the gym owner/);
    }
    expect(owner.accounts.get('staff@neofit.test')!.password).toBe(OWNER.password);
  });

  it('refuses a wrong code, and locks after five wrong codes', async () => {
    await start();
    for (let i = 0; i < 5; i++) expect((await verify(OWNER.email, '00000000')).body.error).toMatch(/wrong or has expired/);
    expect((await verify(OWNER.email, CODE)).body.error).toMatch(/Too many wrong codes/);
  });

  it('checks the input', async () => {
    await start();
    expect((await api.request('POST', '/api/email-reset/request', { email: 'nope' })).status).toBe(400);
    expect((await verify(OWNER.email, '123')).status).toBe(400);
    expect((await verify(OWNER.email, CODE, 'short')).status).toBe(400);
  });

  it('says it needs the installed app when there are no cloud keys', async () => {
    api = await TestServer.start();
    const res = await api.request('POST', '/api/email-reset/request', { email: OWNER.email });
    expect(res.status).toBe(503);
    expect(res.body.error).toMatch(/installed app/);
  });
});
