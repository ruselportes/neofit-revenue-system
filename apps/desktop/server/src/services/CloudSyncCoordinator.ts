import type { MemberChange, MemberSync } from '@neofit/core';

/**
 * Queues changes for the cloud and publishes them after every change and every five minutes. Before each publish it
 * pulls what the phone changed (members' own changes, members and renewals that staff entered), if a puller is given,
 * so the desk never sends the cloud an older copy of a member. At start it also queues members that never reached
 * the cloud, if a backfill is given.
 * Publishing is switched on only when a cloud publisher is configured; until then changes
 * wait in the outbox.
 */
export class CloudSyncCoordinator {
  private timer: ReturnType<typeof setInterval> | null = null;
  private pulling: Promise<void> | null = null;

  constructor(
    private readonly sync: MemberSync,
    private publishing: boolean,
    private readonly onError: (error: unknown) => void = () => undefined,
    private readonly pull?: () => Promise<void>,
    private readonly backfill?: () => Promise<void>,
  ) {}

  async record(change: MemberChange): Promise<void> {
    await this.sync.queueChange(change);
    if (this.publishing) this.publishNow();
  }

  publishNow(): void {
    void this.tick();
  }

  /** Brings the phone's changes in, if the cloud is connected. Calls made while one is running share it. */
  async refresh(): Promise<void> {
    if (!this.pull || !this.publishing) return;
    this.pulling ??= this.pull()
      .catch(this.onError)
      .finally(() => {
        this.pulling = null;
      });
    await this.pulling;
  }

  /** Pulls the phone's changes, then publishes. A failed pull does not stop the publish. */
  async tick(): Promise<void> {
    await this.refresh();
    await this.sync.publishPending().catch(this.onError);
  }

  start(intervalMs = 5 * 60_000): void {
    if (!this.publishing || this.timer) return;
    void (this.backfill ? this.backfill().catch(this.onError) : Promise.resolve()).then(() => this.tick());
    this.timer = setInterval(() => void this.tick(), intervalMs);
    this.timer.unref();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
