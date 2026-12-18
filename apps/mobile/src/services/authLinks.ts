export interface LinkTokens {
  accessToken: string;
  refreshToken: string;
}

/**
 * Reads the tokens from the sign-in link a member opens. Supabase puts them after "#"
 * (or after "?") in the address. Returns null for any other address.
 */
export function parseAuthUrl(url: string): LinkTokens | null {
  const hash = url.indexOf('#');
  const query = url.indexOf('?');
  const afterHash = hash >= 0 ? url.slice(hash + 1) : '';
  // The query part ends where the "#" starts, if the "#" comes after the "?".
  const queryEnd = hash > query ? hash : undefined;
  const afterQuery = query >= 0 ? url.slice(query + 1, queryEnd) : '';
  const parts = [afterHash, afterQuery];

  for (const part of parts) {
    if (!part) continue;
    const params = new URLSearchParams(part);
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    if (accessToken && refreshToken) return { accessToken, refreshToken };
  }
  return null;
}
