// Pure rules of the staff-access function (SDD Section 4.11). No Deno APIs, so it can be tested.

export type StaffAction =
  | { action: 'add'; email: string; fullName: string }
  | { action: 'resend'; profileId: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Checks the request body; returns the action or a message for the caller. The email is trimmed and lowercased. */
export function parseStaffRequest(body: unknown): { ok: true; value: StaffAction } | { ok: false; error: string } {
  if (body === null || typeof body !== 'object') return { ok: false, error: 'Request body must be a JSON object.' };
  const { action, email, fullName, profileId } = body as Record<string, unknown>;

  if (action === 'add') {
    const name = typeof fullName === 'string' ? fullName.trim().replace(/\s+/g, ' ') : '';
    if (!name) return { ok: false, error: 'Enter the staff member’s full name.' };
    if (name.length < 2) return { ok: false, error: 'The name must have at least 2 characters.' };
    if (name.length > 100) return { ok: false, error: 'The name is too long.' };
    const address = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!EMAIL.test(address)) return { ok: false, error: 'Enter a valid email address.' };
    return { ok: true, value: { action, email: address, fullName: name } };
  }

  if (action === 'resend') {
    if (typeof profileId !== 'string' || !UUID.test(profileId)) return { ok: false, error: 'profileId must be a UUID.' };
    return { ok: true, value: { action, profileId } };
  }

  return { ok: false, error: 'action must be "add" or "resend".' };
}

/** Why an email cannot be given to a new staff member, or null if it is free. */
export function emailTakenMessage(inUse: { member: boolean; staff: boolean }): string | null {
  if (inUse.staff) return 'That email address already has a staff or owner account.';
  if (inUse.member) return 'That email address belongs to a member. Use a different one.';
  return null;
}
