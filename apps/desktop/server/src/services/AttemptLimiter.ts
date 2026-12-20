/**
 * Counts failed attempts per key (for example an email address) and locks the key for a while after too many.
 * Kept in memory: it starts again when the app restarts, which is enough to make guessing passwords slow.
 */
export class AttemptLimiter {
  private readonly entries = new Map<string, { count: number; firstAt: number; lockedUntil: number }>();

  constructor(
    private readonly now: () => number,
    /** Failures allowed inside the window before the key is locked. */
    private readonly maxFailures: number,
    private readonly windowMs: number,
    private readonly lockMs: number,
  ) {}

  /** Milliseconds the key is still locked for; 0 when it may try. */
  lockedFor(key: string): number {
    const entry = this.entries.get(key);
    if (!entry) return 0;
    const left = entry.lockedUntil - this.now();
    if (left > 0) return left;
    if (entry.lockedUntil !== 0 || this.now() - entry.firstAt > this.windowMs) this.entries.delete(key); // lock over, or old failures
    return 0;
  }

  /** Records a failed attempt. The failure that reaches the limit starts the lock. */
  fail(key: string): void {
    const now = this.now();
    const entry = this.entries.get(key);
    const fresh = !entry || entry.lockedUntil !== 0 || now - entry.firstAt > this.windowMs;
    const count = fresh ? 1 : entry.count + 1;
    this.entries.set(key, {
      count,
      firstAt: fresh ? now : entry.firstAt,
      lockedUntil: count >= this.maxFailures ? now + this.lockMs : 0,
    });
  }

  /** A correct attempt wipes the failures. */
  clear(key: string): void {
    this.entries.delete(key);
  }
}
