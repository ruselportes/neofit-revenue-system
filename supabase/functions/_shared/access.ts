// Pure rules of the member-access function (SDD Section 4.11). No Deno APIs, so it can be tested.

/** `email` is a new address the owner wants; `replaces` is the address the owner saw when asking for it. */
export type AccessAction =
  | { action: 'invite'; accountId: string; email?: string; replaces?: string }
  | { action: 'remove'; accountId: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Checks the request body; returns the action or a message for the caller. */
export function parseAccessRequest(body: unknown): { ok: true; value: AccessAction } | { ok: false; error: string } {
  if (body === null || typeof body !== 'object') return { ok: false, error: 'Request body must be a JSON object.' };
  const { action, accountId } = body as Record<string, unknown>;
  if (action !== 'invite' && action !== 'remove') return { ok: false, error: 'action must be "invite" or "remove".' };
  if (typeof accountId !== 'string' || !UUID.test(accountId)) return { ok: false, error: 'accountId must be a UUID.' };
  if (action === 'remove') return { ok: true, value: { action, accountId } };
  const { email, replaces } = body as Record<string, unknown>;
  if (email === undefined) return { ok: true, value: { action, accountId } };
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return { ok: false, error: 'Enter a valid email address.' };
  if (typeof replaces !== 'string') return { ok: false, error: 'replaces must hold the current email address.' };
  return { ok: true, value: { action, accountId, email: email.trim().toLowerCase(), replaces: replaces.trim().toLowerCase() } };
}

/**
 * Whether an owner's change of email may go ahead. `current` is the address in use now. If it is no longer the one the
 * owner saw, the member (or someone else) changed it in the meantime and nothing is overwritten.
 */
export function emailChangeConflict(current: string | null, email: string, replaces: string): string | null {
  const now = (current ?? '').toLowerCase();
  if (now === email || now === replaces) return null;
  return `This member's email was changed to ${now || 'nothing'} in the meantime. Nothing was changed: close the member, open it again and check the address.`;
}

/** Only an active owner may invite or remove members. */
export function mayManageMembers(profile: { role: string; is_active: boolean } | null): boolean {
  return profile !== null && profile.role === 'owner' && profile.is_active === true;
}

/**
 * Which address an invite goes to. `signIn` is what the member signs in with now (null before the first invite),
 * `record` is the member row, `requested` a new address the owner typed.
 * A row that differs from the sign-in with nothing requested is an owner edit not yet applied (an older desktop saves
 * the address first, then invites): only the owner's call may move the sign-in to it. A staff resend never moves it
 * and never overwrites the row.
 */
export function inviteAddress(input: { signIn: string | null; record: string | null; requested?: string; isOwner: boolean }): {
  address: string | null;
  writeRecord: boolean;
} {
  const { signIn, record, requested, isOwner } = input;
  const differs = (a: string | null, b: string | null) => (a ?? '').toLowerCase() !== (b ?? '').toLowerCase();
  if (requested !== undefined && differs(requested, signIn ?? record)) return { address: requested, writeRecord: true };
  if (!signIn) return { address: record, writeRecord: false };
  if (isOwner && record && differs(record, signIn)) return { address: record, writeRecord: false };
  return { address: signIn, writeRecord: isOwner && differs(signIn, record) };
}

/** Supabase says "already registered" in a few ways; all of them mean the member has an account. */
export function isAlreadyRegistered(error: { code?: string; message?: string; status?: number } | null): boolean {
  if (!error) return false;
  return (
    error.code === 'email_exists' ||
    error.code === 'user_already_exists' ||
    /already (been )?registered|already exists/i.test(error.message ?? '')
  );
}
