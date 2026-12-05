/**
 * Rules for what members and staff may change about themselves, the same as the desktop's (and the database's):
 * a contact number and a person's name. Also the small helpers for profile photos.
 */

/** Digits with an optional leading + and spaces, dashes or brackets; 7 to 15 digits. Empty is allowed (no number). */
export function contactProblem(contact: string): string | null {
  const v = contact.trim();
  if (v === '') return null;
  if (!/^[+(]?[0-9][0-9 ()-]*$/.test(v)) return 'Contact number can only have digits, spaces, dashes and brackets (and a + at the start).';
  const digits = v.replace(/\D/g, '').length;
  if (digits < 7 || digits > 15) return 'Contact number must have 7 to 15 digits.';
  return null;
}

/** At least 2 letters; letters, spaces and . ' - only (no numbers or symbols). */
export function nameProblem(name: string): string | null {
  const v = name.trim().replace(/\s+/g, ' ');
  if ((v.match(/\p{L}/gu)?.length ?? 0) < 2) return 'Name must have at least 2 letters.';
  if (v.length > 100) return 'The name is too long.';
  if (!/^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u.test(v)) return "Name can only have letters, spaces and . ' - (no numbers or symbols).";
  return null;
}

/**
 * Where a new photo is stored: the person's own folder, with a new file name each time, so a changed photo is never
 * served from an old cache.
 */
export function avatarPathFor(userId: string, now: number = Date.now()): string {
  return `${userId}/${now}.jpg`;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LOOKUP = new Map([...ALPHABET].map((c, i) => [c, i]));

/** Base64 text to bytes, without relying on atob (not in every JavaScript engine the app runs on). */
export function base64ToBytes(base64: string): Uint8Array {
  const clean = base64.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = LOOKUP.get(clean[i]!) ?? 0;
    const b = LOOKUP.get(clean[i + 1]!) ?? 0;
    const c = clean[i + 2] !== undefined ? (LOOKUP.get(clean[i + 2]!) ?? 0) : -1;
    const d = clean[i + 3] !== undefined ? (LOOKUP.get(clean[i + 3]!) ?? 0) : -1;
    out[o++] = (a << 2) | (b >> 4);
    if (c >= 0 && o < out.length) out[o++] = ((b & 15) << 4) | (c >> 2);
    if (d >= 0 && o < out.length) out[o++] = ((c & 3) << 6) | d;
  }
  return out.subarray(0, o);
}
