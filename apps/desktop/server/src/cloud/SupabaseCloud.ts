import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import WebSocket from 'ws';
import type { DateRange } from '@neofit/core';
import { CloudError, CloudUnavailableError } from '../errors';
import type { RateRecord } from '../models';
import type {
  Announcement,
  GymInfo,
  ICloudGymInfo,
  ICloudStaff,
  StaffAccount,
  CloudEntry,
  CloudUpload,
  ICloud,
  ICloudAnnouncements,
  ICloudLogbook,
  ICloudMembers,
  InviteResult,
  MemberAccountRow,
  MemberPaymentRow,
  NewCloudEntry,
  MemberSelfChange,
  WaitingForDesk,
} from './ports';

export interface CloudCredentials {
  url: string;
  anonKey: string;
  ownerEmail: string;
  ownerPassword: string;
}

/** How many rows one request reads when a list is fetched page by page. */
const PAGE = 1000;
/** How many upload ids are sent in one `in (...)` filter. */
const UPLOAD_IDS_PER_REQUEST = 50;
/** Sign in again when the session has less than this long left. */
const SESSION_REFRESH_MARGIN_MS = 60_000;

const UPLOAD_COLUMNS = 'id, date, staff_id, total_entries, total_amount';
const ENTRY_COLUMNS = 'id, upload_id, name, amount, original_text, created_at';
const GYM_INFO_COLUMNS = 'hours, address, phone, email, facebook_url, note, updated_at';

const NETWORK = /fetch failed|network|ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|timed out/i;

/**
 * Makes the Supabase client. The packaged app runs this server on Electron's own Node (v20), which has no
 * built-in WebSocket, and the Supabase library refuses to start without one ("native WebSocket not found").
 * So the `ws` library is passed in explicitly. The desktop never uses realtime; the client just needs to exist.
 */
export function createCloudClient(credentials: Pick<CloudCredentials, 'url' | 'anonKey'>): SupabaseClient {
  return createClient(credentials.url, credentials.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: { transport: WebSocket as unknown as WebSocketLikeConstructor },
  });
}

type WebSocketLikeConstructor = NonNullable<NonNullable<Parameters<typeof createClient>[2]>['realtime']>['transport'];

/**
 * The desktop's connection to Supabase. It signs in as the owner (the credentials come from
 * configuration, never from the source code) and signs in again shortly before the session ends.
 */
export class CloudSession {
  private client: SupabaseClient | null = null;
  private expiresAt = 0;
  private userId = '';

  constructor(private readonly credentials: CloudCredentials) {}

  async db(): Promise<SupabaseClient> {
    if (this.client && Date.now() < this.expiresAt - SESSION_REFRESH_MARGIN_MS) return this.client;

    const client = createCloudClient(this.credentials);
    let result;
    try {
      result = await client.auth.signInWithPassword({
        email: this.credentials.ownerEmail,
        password: this.credentials.ownerPassword,
      });
    } catch (err) {
      throw wrap(err);
    }
    if (result.error || !result.data.session) throw wrap(result.error ?? new Error('Sign-in failed.'));

    this.client = client;
    this.userId = result.data.user.id;
    this.expiresAt = (result.data.session.expires_at ?? 0) * 1000;
    return client;
  }

  async ownerId(): Promise<string> {
    await this.db();
    return this.userId;
  }

  accessToken(): Promise<string> {
    return this.db().then(async (c) => (await c.auth.getSession()).data.session?.access_token ?? '');
  }
}

/** True when the database does not have a column yet (a migration has not been applied). */
const missingColumn = (error: { message: string; code?: string }) =>
  error.code === '42703' || /column .* does not exist/i.test(error.message);

/** The readable message of whatever was thrown (an Error, a Supabase error object, or anything else). */
function messageOf(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'object' && err && 'message' in err) return String((err as { message: unknown }).message);
  return String(err);
}

/** Turns a failure into CloudUnavailableError (no connection) or CloudError (the cloud refused). */
export function wrap(err: unknown): Error {
  const message = messageOf(err);
  if (NETWORK.test(message)) return new CloudUnavailableError();
  return new CloudError(`Cloud request failed: ${message}`);
}

async function run<T>(work: () => PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  let result;
  try {
    result = await work();
  } catch (err) {
    throw wrap(err);
  }
  if (result.error) throw wrap(result.error);
  return result.data;
}

const num = (v: unknown): number => Number(v ?? 0);
/** A database value as text, or null when the column is empty. */
const textOrNull = (v: unknown): string | null => (v == null ? null : String(v));

const toUpload = (r: Record<string, unknown>): CloudUpload => ({
  id: String(r.id),
  date: String(r.date),
  staffId: String(r.staff_id),
  totalEntries: num(r.total_entries),
  totalAmount: num(r.total_amount),
});

const toEntry = (r: Record<string, unknown>): CloudEntry => ({
  id: String(r.id),
  uploadId: String(r.upload_id),
  name: String(r.name),
  amount: r.amount == null ? null : Number(r.amount),
  originalText: String(r.original_text ?? ''),
  createdAt: String(r.created_at),
});

/** Calls one of our Supabase Edge Functions as the owner and returns its JSON answer. */
async function callEdgeFunction<T>(session: CloudSession, credentials: CloudCredentials, name: string, body: unknown): Promise<T> {
  const token = await session.accessToken();
  let res: Response;
  try {
    res = await fetch(`${credentials.url}/functions/v1/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, apikey: credentials.anonKey },
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw wrap(err);
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string } & Record<string, unknown>;
  if (!res.ok) throw new CloudError(data.error ?? `The ${name} function failed (${res.status}).`);
  return data as T;
}

class SupabaseLogbook implements ICloudLogbook {
  constructor(private readonly session: CloudSession) {}

  async uploads(range: DateRange): Promise<CloudUpload[]> {
    const db = await this.session.db();
    const rows: Record<string, unknown>[] = [];
    for (let from = 0; ; from += PAGE) {
      const page = await run(() =>
        db
          .from('logbook_uploads')
          .select(UPLOAD_COLUMNS)
          .gte('date', range.start)
          .lte('date', range.end)
          .order('date')
          .order('id')
          .range(from, from + PAGE - 1),
      );
      const batch = (page ?? []) as Record<string, unknown>[];
      rows.push(...batch);
      if (batch.length < PAGE) break;
    }
    return rows.map(toUpload);
  }

  async findUpload(id: string): Promise<CloudUpload | null> {
    const db = await this.session.db();
    const row = await run(() =>
      db.from('logbook_uploads').select(UPLOAD_COLUMNS).eq('id', id).maybeSingle(),
    );
    return row ? toUpload(row as Record<string, unknown>) : null;
  }

  async entriesOfUploads(uploadIds: readonly string[]): Promise<CloudEntry[]> {
    const db = await this.session.db();
    const out: CloudEntry[] = [];
    for (let i = 0; i < uploadIds.length; i += UPLOAD_IDS_PER_REQUEST) {
      const ids = uploadIds.slice(i, i + UPLOAD_IDS_PER_REQUEST);
      for (let from = 0; ; from += PAGE) {
        const page = await run(() =>
          db
            .from('logbook_entries')
            .select(ENTRY_COLUMNS)
            .in('upload_id', ids as string[])
            .order('created_at')
            .order('id')
            .range(from, from + PAGE - 1),
        );
        const batch = (page ?? []) as Record<string, unknown>[];
        out.push(...batch.map(toEntry));
        if (batch.length < PAGE) break;
      }
    }
    return out;
  }

  async findEntry(id: string): Promise<CloudEntry | null> {
    const db = await this.session.db();
    const row = await run(() =>
      db.from('logbook_entries').select(ENTRY_COLUMNS).eq('id', id).maybeSingle(),
    );
    return row ? toEntry(row as Record<string, unknown>) : null;
  }

  ownerId(): Promise<string> {
    return this.session.ownerId();
  }

  async createUpload(upload: CloudUpload, entries: readonly NewCloudEntry[]): Promise<CloudEntry[]> {
    const db = await this.session.db();
    await run(() =>
      db.from('logbook_uploads').insert({
        id: upload.id,
        date: upload.date,
        staff_id: upload.staffId,
        total_entries: upload.totalEntries,
        total_amount: upload.totalAmount,
        is_synced: true,
        synced_at: new Date().toISOString(),
      }),
    );
    try {
      const rows = await run(() =>
        db
          .from('logbook_entries')
          .insert(entries.map((e) => ({ upload_id: upload.id, name: e.name, amount: e.amount, original_text: '', is_confirmed: true })))
          .select(ENTRY_COLUMNS),
      );
      return (rows as Record<string, unknown>[]).map(toEntry);
    } catch (err) {
      // Do not leave a page without its entries.
      await db.from('logbook_uploads').delete().eq('id', upload.id);
      throw err;
    }
  }

  async updateEntry(id: string, change: NewCloudEntry): Promise<CloudEntry> {
    const db = await this.session.db();
    const row = await run(() =>
      db
        .from('logbook_entries')
        .update({ name: change.name, amount: change.amount })
        .eq('id', id)
        .select(ENTRY_COLUMNS)
        .single(),
    );
    return toEntry(row as Record<string, unknown>);
  }

  async deleteEntry(id: string): Promise<void> {
    const db = await this.session.db();
    await run(() => db.from('logbook_entries').delete().eq('id', id));
  }

  async updateUploadTotals(id: string, totalEntries: number, totalAmount: number): Promise<void> {
    const db = await this.session.db();
    await run(() => db.from('logbook_uploads').update({ total_entries: totalEntries, total_amount: totalAmount }).eq('id', id));
  }

  async deleteUpload(id: string): Promise<void> {
    const db = await this.session.db();
    await run(() => db.from('logbook_uploads').delete().eq('id', id));
  }
}

class SupabaseMembers implements ICloudMembers {
  constructor(
    private readonly session: CloudSession,
    private readonly credentials: CloudCredentials,
  ) {}

  async upsertAccount(row: MemberAccountRow): Promise<void> {
    const db = await this.session.db();
    await run(() =>
      db.from('member_accounts').upsert(
        {
          id: row.id,
          member_id: row.memberId,
          name: row.name,
          email: row.email,
          plan: row.plan,
          status: row.status,
          joined_date: row.joinedDate,
          expiry_date: row.expiryDate,
          updated_at: new Date().toISOString(),
          // The desktop wrote this row, so it has nothing to copy down from it.
          desk_applied_at: new Date().toISOString(),
        },
        { onConflict: 'id' },
      ),
    );
  }

  async selfChanges(): Promise<MemberSelfChange[]> {
    const db = await this.session.db();
    const result = await db
      .from('member_accounts')
      .select('id, contact, contact_changed_at, avatar_path, avatar_changed_at')
      .or('contact_changed_at.not.is.null,avatar_changed_at.not.is.null,contact.is.null')
      .limit(500);
    // The photo migration has not been applied yet: nothing to pull.
    if (result.error && missingColumn(result.error)) return [];
    if (result.error) throw wrap(result.error);
    return (result.data ?? []).map((r: Record<string, unknown>) => ({
      accountId: String(r.id),
      contact: textOrNull(r.contact),
      contactChangedAt: textOrNull(r.contact_changed_at),
      avatarPath: textOrNull(r.avatar_path),
      avatarChangedAt: textOrNull(r.avatar_changed_at),
    }));
  }

  async downloadAvatar(path: string): Promise<Buffer> {
    const db = await this.session.db();
    const blob = await run(() => db.storage.from('avatars').download(path));
    if (!blob) throw new CloudError('Cloud request failed: the photo was not found.');
    return Buffer.from(await blob.arrayBuffer());
  }

  async clearChangeMark(accountId: string, field: 'contact' | 'avatar', changedAt: string): Promise<void> {
    const db = await this.session.db();
    const column = field === 'contact' ? 'contact_changed_at' : 'avatar_changed_at';
    await run(() => db.from('member_accounts').update({ [column]: null }).eq('id', accountId).eq(column, changedAt));
  }

  async publishContact(accountId: string, contact: string): Promise<void> {
    const db = await this.session.db();
    const result = await db.from('member_accounts').update({ contact }).eq('id', accountId).is('contact_changed_at', null);
    // Before the photo migration there is no contact column; that must not hold up the member's other changes.
    if (result.error && missingColumn(result.error)) return;
    if (result.error) throw wrap(result.error);
  }

  async upsertPayment(row: MemberPaymentRow): Promise<void> {
    const db = await this.session.db();
    await run(() =>
      db.from('member_payments').upsert(
        {
          id: row.id,
          account_id: row.accountId,
          receipt_no: row.receiptNo,
          amount: row.amount,
          plan: row.plan,
          period_start: row.periodStart,
          period_end: row.periodEnd,
          paid_at: row.paidAt,
          desk_applied_at: new Date().toISOString(),
        },
        { onConflict: 'id' },
      ),
    );
  }

  async waitingForDesk(): Promise<WaitingForDesk> {
    const db = await this.session.db();
    const accounts = await db
      .from('member_accounts')
      .select('id, member_id, name, contact, email, plan, status, joined_date, expiry_date, invited_at')
      .is('desk_applied_at', null)
      .order('member_id')
      .limit(200);
    // The staff-members migration has not been applied yet: nothing to copy down.
    if (accounts.error && missingColumn(accounts.error)) return { accounts: [], payments: [] };
    if (accounts.error) throw wrap(accounts.error);
    const payments = await db
      .from('member_payments')
      .select('id, account_id, receipt_no, amount, plan, period_start, period_end, paid_at')
      .is('desk_applied_at', null)
      .order('paid_at')
      .limit(500);
    if (payments.error) throw wrap(payments.error);
    return {
      accounts: (accounts.data ?? []).map((r: Record<string, unknown>) => ({
        id: String(r.id),
        memberId: String(r.member_id),
        name: String(r.name),
        contact: r.contact == null ? '' : String(r.contact),
        email: r.email == null || r.email === '' ? null : String(r.email),
        plan: String(r.plan),
        status: String(r.status),
        joinedDate: textOrNull(r.joined_date),
        expiryDate: textOrNull(r.expiry_date),
        invitedAt: textOrNull(r.invited_at),
      })),
      payments: (payments.data ?? []).map((r: Record<string, unknown>) => ({
        id: String(r.id),
        accountId: String(r.account_id),
        receiptNo: String(r.receipt_no),
        amount: Number(r.amount),
        plan: String(r.plan),
        periodStart: textOrNull(r.period_start),
        periodEnd: textOrNull(r.period_end),
        paidAt: String(r.paid_at),
      })),
    };
  }

  async markApplied(table: 'accounts' | 'payments', ids: readonly string[], emails?: ReadonlyMap<string, string | null>): Promise<void> {
    if (ids.length === 0) return;
    const db = await this.session.db();
    const name = table === 'accounts' ? 'member_accounts' : 'member_payments';
    const applied = { desk_applied_at: new Date().toISOString() };
    if (!emails) {
      await run(() => db.from(name).update(applied).in('id', [...ids]).is('desk_applied_at', null));
      return;
    }
    // One at a time: the member may have changed the address between the pull and now.
    for (const id of ids) {
      const email = emails.get(id) ?? null;
      await run(() => {
        const query = db.from(name).update(applied).eq('id', id).is('desk_applied_at', null);
        return email === null ? query.is('email', null) : query.eq('email', email);
      });
    }
  }

  async highestMemberNumber(): Promise<number> {
    const db = await this.session.db();
    const rows = await run(() => db.from('member_accounts').select('member_id').limit(20000));
    let highest = 0;
    for (const row of (rows ?? []) as Array<{ member_id: string }>) {
      // Member ids look like "M-0042"; anything else counts as 0.
      const digits = /^M-(\d+)$/.exec(row.member_id)?.[1];
      highest = Math.max(highest, Number(digits ?? 0));
    }
    return highest;
  }

  async upsertRates(rates: readonly RateRecord[]): Promise<void> {
    const db = await this.session.db();
    const now = new Date().toISOString();
    await run(() =>
      db.from('rates').upsert(
        rates.map((r) => ({ category: r.category, type: r.type, monthly: r.monthly, semi: r.semi, daily: r.daily, updated_at: now })),
        { onConflict: 'category,type' },
      ),
    );
  }

  invite(accountId: string, change?: { email: string; replaces: string }): Promise<InviteResult> {
    return this.callFunction<InviteResult>({ action: 'invite', accountId, ...change });
  }

  async removeAccount(accountId: string): Promise<void> {
    try {
      await this.callFunction({ action: 'remove', accountId });
    } catch (err) {
      // A member who never reached the cloud has nothing to remove there.
      if (err instanceof Error && /account not found/i.test(err.message)) return;
      throw err;
    }
  }

  private callFunction<T>(body: unknown): Promise<T> {
    return callEdgeFunction<T>(this.session, this.credentials, 'member-access', body);
  }
}

class SupabaseAnnouncements implements ICloudAnnouncements {
  constructor(private readonly session: CloudSession) {}

  async list(): Promise<Announcement[]> {
    const db = await this.session.db();
    const rows = await run(() => db.from('announcements').select('id, title, body, posted_at').order('posted_at', { ascending: false }));
    return (rows as Record<string, unknown>[]).map(toAnnouncement);
  }

  async post(title: string, body: string): Promise<Announcement> {
    const db = await this.session.db();
    const row = await run(() => db.from('announcements').insert({ title, body }).select('id, title, body, posted_at').single());
    return toAnnouncement(row as Record<string, unknown>);
  }

  async remove(id: string): Promise<void> {
    const db = await this.session.db();
    await run(() => db.from('announcements').delete().eq('id', id));
  }
}

class SupabaseGymInfo implements ICloudGymInfo {
  constructor(private readonly session: CloudSession) {}

  async get(): Promise<GymInfo> {
    const db = await this.session.db();
    const row = await run(() => db.from('gym_info').select(GYM_INFO_COLUMNS).eq('id', 1).maybeSingle());
    return toGymInfo((row ?? {}) as Record<string, unknown>);
  }

  async save(info: Omit<GymInfo, 'updatedAt'>): Promise<GymInfo> {
    const db = await this.session.db();
    const row = await run(() =>
      db
        .from('gym_info')
        .upsert(
          { id: 1, hours: info.hours, address: info.address, phone: info.phone, email: info.email, facebook_url: info.facebookUrl, note: info.note, updated_at: new Date().toISOString() },
          { onConflict: 'id' },
        )
        .select(GYM_INFO_COLUMNS)
        .single(),
    );
    return toGymInfo(row as Record<string, unknown>);
  }
}

class SupabaseStaff implements ICloudStaff {
  constructor(
    private readonly session: CloudSession,
    private readonly credentials: CloudCredentials,
  ) {}

  async list(): Promise<StaffAccount[]> {
    const db = await this.session.db();
    const rows = await run(() => db.from('profiles').select('id, email, full_name, is_active').eq('role', 'staff').order('full_name'));
    return ((rows ?? []) as Array<Record<string, unknown>>).map((r) => ({
      id: String(r.id),
      email: String(r.email),
      fullName: String(r.full_name),
      isActive: r.is_active !== false,
    }));
  }

  async add(fullName: string, email: string): Promise<{ codeSent: boolean }> {
    const data = await this.callFunction<{ codeSent?: boolean }>({ action: 'add', fullName, email });
    return { codeSent: data.codeSent !== false };
  }

  async setActive(id: string, isActive: boolean): Promise<void> {
    const db = await this.session.db();
    // Only staff rows: the owner's own account can never be turned off from here.
    const rows = await run(() => db.from('profiles').update({ is_active: isActive }).eq('id', id).eq('role', 'staff').select('id'));
    if (!rows || (rows as unknown[]).length === 0) throw new CloudError('Staff account not found.');
  }

  async resendCode(id: string): Promise<void> {
    await this.callFunction({ action: 'resend', profileId: id });
  }

  private callFunction<T>(body: unknown): Promise<T> {
    return callEdgeFunction<T>(this.session, this.credentials, 'staff-access', body);
  }
}

const toGymInfo = (r: Record<string, unknown>): GymInfo => ({
  hours: Array.isArray(r.hours) ? (r.hours as GymInfo['hours']) : [],
  address: String(r.address ?? ''),
  phone: String(r.phone ?? ''),
  email: String(r.email ?? ''),
  facebookUrl: String(r.facebook_url ?? ''),
  note: String(r.note ?? ''),
  updatedAt: r.updated_at ? String(r.updated_at) : null,
});

const toAnnouncement = (r: Record<string, unknown>): Announcement => ({
  id: String(r.id),
  title: String(r.title),
  body: String(r.body),
  postedAt: String(r.posted_at),
});

/** All cloud features of the desktop, over one owner session. */
export class SupabaseCloud implements ICloud {
  readonly logbook: ICloudLogbook;
  readonly members: ICloudMembers;
  readonly announcements: ICloudAnnouncements;
  readonly gymInfo: ICloudGymInfo;
  readonly staff: ICloudStaff;

  constructor(credentials: CloudCredentials) {
    const session = new CloudSession(credentials);
    this.logbook = new SupabaseLogbook(session);
    this.members = new SupabaseMembers(session, credentials);
    this.announcements = new SupabaseAnnouncements(session);
    this.gymInfo = new SupabaseGymInfo(session);
    this.staff = new SupabaseStaff(session, credentials);
  }
}
