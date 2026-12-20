import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FakeCloud } from './fakeCloud';
import { TestServer } from './helpers';

/** The Revenue screen used to ask the cloud 28 times and re-do the same month 14 times, each time stopping the whole app. */
describe('revenue report', () => {
  let cloud: FakeCloud;
  let api: TestServer;
  let token: string;

  beforeEach(async () => {
    cloud = new FakeCloud();
    cloud.seedPage('2026-11-04', [['Ian', 450], ['Rose', 90]]); // the clock of the test server is fixed at 2026-11-04
    cloud.seedPage('2026-10-10', [['Dimple', 20]]);
    cloud.seedPage('2026-03-02', [['Matthew', 60]]);
    api = await TestServer.start({ cloud });
    token = await api.login();
  });
  afterEach(() => api.stop());

  const revenue = () => api.request('GET', '/api/revenue?year=2026&month=11', undefined, token);

  it('gives the month, the month before and the year from the logbook', async () => {
    const res = await revenue();
    expect(res.status).toBe(200);
    expect(res.body.logbookTotal).toBe(540);
    expect(res.body.previous).toMatchObject({ year: 2026, month: 10, total: 20 });
    expect(res.body.yearTotal).toBe(540 + 20 + 60);
  });

  it('asks the cloud for the logbook once for the whole report', async () => {
    await revenue();
    expect(cloud.calls.uploads).toBe(1);
  });

  it('asks the cloud once even when several screens ask at the same moment', async () => {
    // A real cloud takes time to answer, and that is when requests pile up: give the fake one a delay.
    const ask = cloud.logbook.uploads.bind(cloud.logbook);
    cloud.logbook.uploads = async (range) => {
      await new Promise((r) => setTimeout(r, 60));
      return ask(range);
    };
    const answers = await Promise.all(Array.from({ length: 8 }, revenue));
    expect(answers.every((a) => a.status === 200)).toBe(true);
    expect(new Set(answers.map((a) => JSON.stringify(a.body))).size).toBe(1);
    expect(cloud.calls.uploads).toBe(1);
  });

  it('shows a logbook correction at once, not the older figure', async () => {
    expect((await revenue()).body.logbookTotal).toBe(540);
    const added = await api.request('POST', '/api/logbook/entries', { date: '2026-11-04', entries: [{ name: 'Carlo', amount: 100 }] }, token);
    expect(added.status).toBe(201);
    expect((await revenue()).body.logbookTotal).toBe(640);
  });
});
