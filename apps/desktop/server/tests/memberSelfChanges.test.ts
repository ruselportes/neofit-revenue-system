import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FakeCloud } from './fakeCloud';
import { TestServer } from './helpers';

const member = (over: object = {}) => ({
  name: 'Rose Garcia',
  contact: '09171234567',
  email: 'rose@example.com',
  plan: 'Regular Plan - Monthly (No Treadmill)',
  ...over,
});

describe("members' own changes from the phone", () => {
  let cloud: FakeCloud;
  let api: TestServer;
  let token: string;
  let cloudId: string;

  beforeEach(async () => {
    cloud = new FakeCloud();
    api = await TestServer.start({ cloud });
    token = await api.login();
    await api.request('POST', '/api/members', member(), token);
    cloudId = (await api.request('POST', '/api/members/1/invite', {}, token)).body.member.cloudId;
  });
  afterEach(() => api.stop());

  const local = async () => (await api.request('GET', '/api/members/1', undefined, token)).body;
  const pull = () => api.container.memberSelfChanges!.pull();

  it('sends the desk contact number with the invite', () => {
    expect(cloud.phoneSide.get(cloudId)?.contact).toBe('09171234567');
  });

  it('applies a new contact number and clears the mark', async () => {
    cloud.memberEdits(cloudId, { contact: '0918 765 4321' });
    await pull();
    expect((await local()).contact).toBe('0918 765 4321');
    expect(cloud.phoneSide.get(cloudId)?.contactChangedAt).toBeNull();
  });

  it('applies a new photo as the member photo; removing it on the phone keeps the desk photo', async () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
    cloud.memberEdits(cloudId, { photo: jpeg });
    await pull();
    expect((await local()).photo).toBe(`data:image/jpeg;base64,${jpeg.toString('base64')}`);
    expect(cloud.phoneSide.get(cloudId)?.avatarChangedAt).toBeNull();

    cloud.memberEdits(cloudId, { photo: null }, '2026-12-05T11:00:00.000Z');
    await pull();
    expect((await local()).photo).toBe(`data:image/jpeg;base64,${jpeg.toString('base64')}`);
    expect(cloud.phoneSide.get(cloudId)?.avatarChangedAt).toBeNull();
  });

  it('does not overwrite a waiting phone change with the desk number', async () => {
    cloud.memberEdits(cloudId, { contact: '09180000000' });
    // The desk edits the member before the pull: the publish must not replace the member's newer number.
    expect((await api.request('PUT', '/api/members/1', { address: 'Davao City' }, token)).status).toBe(200);
    expect(cloud.phoneSide.get(cloudId)?.contact).toBe('09180000000');
    await api.container.cloud.tick();
    expect((await local()).contact).toBe('09180000000');
  });

  it('keeps a newer change made while the first was being applied', async () => {
    cloud.memberEdits(cloudId, { contact: '09180000001' }, 'first');
    const original = cloud.members.clearChangeMark;
    cloud.members.clearChangeMark = async (id, field, at) => {
      cloud.memberEdits(cloudId, { contact: '09180000002' }, 'second');
      return original(id, field, at);
    };
    await pull();
    expect(cloud.phoneSide.get(cloudId)?.contactChangedAt).toBe('second');
    cloud.members.clearChangeMark = original;
    await pull();
    expect((await local()).contact).toBe('09180000002');
  });

  it('fills in the contact of members invited before numbers were sent', async () => {
    cloud.phoneSide.get(cloudId)!.contact = null;
    await pull();
    expect(cloud.phoneSide.get(cloudId)?.contact).toBe('09171234567');
  });

  it('carries on with other members when one photo cannot be downloaded', async () => {
    cloud.memberEdits(cloudId, { photo: Buffer.from([1]) });
    cloud.avatarFiles.clear();
    await api.request('POST', '/api/members', member({ name: 'Ann Cruz', email: 'ann@example.com' }), token);
    const second = (await api.request('POST', '/api/members/2/invite', {}, token)).body.member.cloudId;
    cloud.memberEdits(second, { contact: '09179999999' });
    await expect(pull()).rejects.toThrow(/not found/);
    expect((await api.request('GET', '/api/members/2', undefined, token)).body.contact).toBe('09179999999');
    // The failed photo stays marked, so it is tried again next time.
    expect(cloud.phoneSide.get(cloudId)?.avatarChangedAt).not.toBeNull();
  });
});
