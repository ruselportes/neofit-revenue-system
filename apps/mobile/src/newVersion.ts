/** The download page. The alert always opens this address; it is never taken from the version file. */
export const DOWNLOAD_PAGE = 'https://neofit-revenue-system-site.vercel.app';

/** Says which app version the download page offers: { "latest": "1.0.0" }. Kept in site/app-version.json. */
const VERSION_FILE = `${DOWNLOAD_PAGE}/app-version.json`;
const TIMEOUT_MS = 5000;

const VERSION = /^\d+\.\d+\.\d+$/;

/** True when `latest` is a higher version than `installed`. False when either one is not three numbers. */
export function isNewer(latest: unknown, installed: string): latest is string {
  if (typeof latest !== 'string' || !VERSION.test(latest) || !VERSION.test(installed)) return false;
  const a = latest.split('.').map(Number);
  const b = installed.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i]! > b[i]!;
  }
  return false;
}

/**
 * Asks the download page for its app version. Returns it when it is newer than the installed one, otherwise null.
 * Without a connection, or with a file that cannot be read, it returns null, so the app opens as usual.
 */
export async function findNewVersion(installed: string, get: typeof fetch = fetch): Promise<string | null> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const response = await get(VERSION_FILE, { signal: abort.signal, headers: { 'Cache-Control': 'no-cache' } });
    if (!response.ok) return null;
    const latest = ((await response.json()) as { latest?: unknown } | null)?.latest;
    return isNewer(latest, installed) ? latest : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
