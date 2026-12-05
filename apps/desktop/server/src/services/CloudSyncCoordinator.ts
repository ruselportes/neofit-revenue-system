import type { MemberChange, MemberSync } from '@neofit/core';

/**
 * Queues changes for the cloud and publishes them after every change and every five minutes. Every five minutes (and
 * at start) it first pulls members' own changes from the phone, if a puller is given.
 * Publishing is switched on only when a cloud publisher is configured; until then changes
 * wait in the outbox.
 */
export class CloudSyncCoordinator {
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly sync: MemberSync,
    private publishing: boolean,
    private readonly onError: (error: unknown) => void = () => undefined,
    private readonly pull?: () => Promise<void>,
  ) {}

  async record(change: MemberChange): Promise<void> {
    await this.sync.queueChange(change);
    if (this.publishing) this.publishNow();
  }

  publishNow(): void {
    this.sync.publishPending().catch(this.onError);
  }

  /** Pulls the phone's changes, then publishes. A failed pull does not stop the publish. */
  async tick(): Promise<void> {
    if (this.pull) await this.pull().catch(this.onError);
    await this.sync.publishPending().catch(this.onError);
  }

  start(intervalMs = 5 * 60_000): void {
    if (!this.publishing || this.timer) return;
    void this.tick();
    this.timer = setInterval(() => void this.tick(), intervalMs);
    this.timer.unref();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
