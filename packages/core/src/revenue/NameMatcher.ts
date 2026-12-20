/** Two rows of numbers reused by every comparison (names are short; see distanceAtMost). */
const ROW_A = new Int32Array(256);
const ROW_B = new Int32Array(256);

/**
 * Decides whether a handwritten logbook name and a member-record name are the same person.
 * Two names match when, after trimming extra spaces and ignoring case, they are equal,
 * one contains the other, or their Levenshtein distance is at most 2 or 30% of the longer name.
 */
export class NameMatcher {
  constructor(private readonly maxRelativeDistance = 0.3) {}

  matches(a: string, b: string): boolean {
    return this.matchesNormalized(NameMatcher.normalize(a), NameMatcher.normalize(b));
  }

  /**
   * The same rule for names that already went through `normalize`. The revenue engine compares one payment with every
   * logbook name of the day, so it cleans each name once and calls this, instead of cleaning both names every time.
   */
  matchesNormalized(x: string, y: string): boolean {
    if (x.length === 0 || y.length === 0) return false;
    // A name can only contain a name that is not longer than itself.
    if (x === y || (x.length > y.length && x.includes(y)) || (y.length > x.length && y.includes(x))) return true;
    const allowed = Math.max(2, Math.floor(Math.max(x.length, y.length) * this.maxRelativeDistance));
    // The distance is never smaller than the difference in length, so names of very different length cannot match:
    // the slow edit-distance work is skipped for them (most pairs).
    if (Math.abs(x.length - y.length) > allowed) return false;
    return NameMatcher.distanceAtMost(x, y, allowed);
  }

  /**
   * True when `a` can be turned into `b` with at most `max` single-letter changes. Gives the same answer as
   * `levenshtein(a, b) <= max`, but reuses two rows instead of making new ones, and stops as soon as every way
   * through is already over the limit (the smallest value in a row never goes down).
   */
  static distanceAtMost(a: string, b: string, max: number): boolean {
    const n = a.length;
    const m = b.length;
    if (Math.abs(n - m) > max) return false;
    if (n >= ROW_A.length || m >= ROW_A.length) return NameMatcher.levenshtein(a, b) <= max; // very long text: the plain way
    let prev = ROW_A;
    let cur = ROW_B;
    for (let j = 0; j <= m; j += 1) prev[j] = j;
    for (let i = 1; i <= n; i += 1) {
      cur[0] = i;
      let rowMin = i;
      const ca = a.charCodeAt(i - 1);
      for (let j = 1; j <= m; j += 1) {
        const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
        const v = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + cost);
        cur[j] = v;
        if (v < rowMin) rowMin = v;
      }
      if (rowMin > max) return false;
      const t = prev;
      prev = cur;
      cur = t;
    }
    return prev[m]! <= max;
  }

  static normalize(name: string): string {
    return (name ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
  }

  /** Number of single-letter changes needed to turn `a` into `b`. */
  static levenshtein(a: string, b: string): number {
    let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const current = [i];
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        current[j] = Math.min((previous[j] ?? 0) + 1, (current[j - 1] ?? 0) + 1, (previous[j - 1] ?? 0) + cost);
      }
      previous = current;
    }
    return previous[b.length] ?? 0;
  }
}
