import type { SupabaseClient } from '@supabase/supabase-js';
import { deskPaymentTotals, manilaDay, type IUploadGateway, type LogbookUpload, type UploadTotal } from '@neofit/core';
import { v5 as uuidv5 } from 'uuid';
import type { GymInfo } from '../gymInfo';
import { avatarPathFor, base64ToBytes } from '../profileRules';
import type {
  AnnouncementRow,
  DeskMember,
  DeskTermsResult,
  EntryRow,
  MemberAccount,
  MemberPaymentRecord,
  MembershipStatusText,
  Profile,
  RateRow,
  UploadSummary,
} from './types';

const PAGE = 1000;

/** A failed cloud call. The message is the database's; the screens show it as is. */
export class CloudFailure extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CloudFailure';
  }
}

function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new CloudFailure(result.error.message);
  return result.data;
}

/** Calls an Edge Function. A refusal from the function comes back as its own message (such as "That email address belongs to a member"). */
export async function invokeFunction<T>(db: SupabaseClient, name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.functions.invoke(name, { body });
  if (!error) return data as T;
  const response = (error as { context?: unknown }).context;
  const message = response instanceof Response ? ((await response.json().catch(() => null)) as { error?: string } | null)?.error : undefined;
  if (message) throw new CloudFailure(message);
  throw new CloudFailure(/fetch|network/i.test(error.message) ? 'Cannot reach the server. Check your connection and try again.' : error.message);
}

type Row = Record<string, unknown>;
const num = (v: unknown) => Number(v ?? 0);
const text = (v: unknown) => (v === null || v === undefined ? null : String(v));

/** Reads every page of a long list (the API returns at most 1,000 rows at a time). */
async function readAll(fetchPage: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE) {
    const page = (check(await fetchPage(from, from + PAGE - 1)) ?? []) as Row[];
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

const toSummary = (r: Row): UploadSummary => ({
  id: String(r.id),
  date: String(r.date),
  staffId: String(r.staff_id),
  staffName: text((r.profiles as { full_name?: string } | null)?.full_name),
  totalEntries: num(r.total_entries),
  totalAmount: num(r.total_amount),
  createdAt: String(r.created_at ?? ''),
  isSynced: r.is_synced === true,
});

/** Logbook pages in the cloud. It is also the gateway the offline queue sends pages through. */
export class UploadRepository implements IUploadGateway {
  constructor(private readonly db: SupabaseClient) {}

  /**
   * Saves a page and its entries. Both use fixed ids (the entry ids come from the page id and the
   * row number), so sending the same page twice replaces it and never creates duplicate rows.
   */
  async upsertUpload(upload: LogbookUpload): Promise<void> {
    check(
      await this.db.from('logbook_uploads').upsert(
        {
          id: upload.id,
          date: upload.date,
          staff_id: upload.staffId,
          total_entries: upload.totalEntries,
          total_amount: upload.totalAmount.pesos,
          is_synced: true,
          synced_at: new Date().toISOString(),
        },
        { onConflict: 'id' },
      ),
    );
    if (upload.entries.length === 0) return;
    check(
      await this.db.from('logbook_entries').upsert(
        upload.entries.map((e, i) => ({
          id: uuidv5(String(i), upload.id),
          upload_id: upload.id,
          original_text: e.originalText,
          name: e.name,
          amount: e.amount ? e.amount.pesos : null,
          is_confirmed: true,
          is_duplicate: e.isDuplicate,
        })),
        { onConflict: 'id' },
      ),
    );
  }

  /** The signed-in staff member's own pages, newest first. */
  async mine(staffId: string, limit = 200): Promise<UploadSummary[]> {
    const rows = check(
      await this.db
        .from('logbook_uploads')
        .select('id, date, staff_id, total_entries, total_amount, created_at, is_synced')
        .eq('staff_id', staffId)
        .order('date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(limit),
    );
    return ((rows ?? []) as Row[]).map(toSummary);
  }

  /** Every page from every staff member, newest first, with the staff member's name. */
  async all(limit = 200): Promise<UploadSummary[]> {
    const rows = check(
      await this.db
        .from('logbook_uploads')
        .select('id, date, staff_id, total_entries, total_amount, created_at, is_synced, profiles(full_name)')
        .order('date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(limit),
    );
    return ((rows ?? []) as unknown as Row[]).map(toSummary);
  }

  async entriesOf(uploadId: string): Promise<EntryRow[]> {
    const rows = check(
      await this.db.from('logbook_entries').select('id, name, amount, is_duplicate').eq('upload_id', uploadId).order('created_at').order('id'),
    );
    return ((rows ?? []) as Row[]).map((r) => ({
      id: String(r.id),
      name: String(r.name),
      amount: r.amount === null ? null : num(r.amount),
      isDuplicate: r.is_duplicate === true,
    }));
  }

  /** Totals per page since a date, for the owner's Dashboard. */
  async totalsSince(from: string): Promise<UploadTotal[]> {
    const rows = await readAll((a, b) =>
      this.db
        .from('logbook_uploads')
        .select('date, total_amount, total_entries')
        .gte('date', from)
        .eq('is_synced', true)
        .order('date')
        .order('id')
        .range(a, b),
    );
    return rows.map((r) => ({ date: String(r.date), total: num(r.total_amount), entries: num(r.total_entries) }));
  }
}

const toProfile = (r: Row): Profile => ({
  id: String(r.id),
  email: String(r.email),
  fullName: String(r.full_name),
  role: r.role === 'owner' ? 'owner' : 'staff',
  isActive: r.is_active !== false,
  avatarPath: text(r.avatar_path),
});

/** True when the database does not have the photo columns yet (the migration has not been applied). */
const missingColumn = (error: { message: string; code?: string } | null) =>
  !!error && (error.code === '42703' || /column .* does not exist/i.test(error.message));

/** Profile photos in the private "avatars" bucket. Each person writes only their own folder (Storage policies). */
export class AvatarStore {
  constructor(private readonly db: SupabaseClient) {}

  /** Uploads a JPEG (base64) as a new file in the signed-in person's own folder and returns its path. */
  async upload(base64: string): Promise<string> {
    const { data } = await this.db.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) throw new CloudFailure('Sign in again to change your photo.');
    const path = avatarPathFor(userId);
    const { error } = await this.db.storage.from('avatars').upload(path, base64ToBytes(base64), { contentType: 'image/jpeg', upsert: false });
    if (error) throw new CloudFailure(/fetch|network/i.test(error.message) ? 'Cannot reach the server. Check your connection and try again.' : error.message);
    return path;
  }

  /** Deletes an old photo. A failure is ignored: the file is no longer used either way. */
  async remove(path: string | null | undefined): Promise<void> {
    if (path) await this.db.storage.from('avatars').remove([path]).catch(() => undefined);
  }

  /** Temporary addresses to show the photos (the bucket is private). Missing or failed ones are left out. */
  async urls(paths: Array<string | null | undefined>): Promise<Map<string, string>> {
    const wanted = [...new Set(paths.filter((p): p is string => !!p))];
    const out = new Map<string, string>();
    if (wanted.length === 0) return out;
    const { data } = await this.db.storage.from('avatars').createSignedUrls(wanted, 60 * 60);
    for (const item of data ?? []) if (item.path && item.signedUrl) out.set(item.path, item.signedUrl);
    return out;
  }
}

export class ProfileRepository {
  constructor(private readonly db: SupabaseClient) {}

  async get(id: string): Promise<Profile | null> {
    let result = await this.db.from('profiles').select('id, email, full_name, role, is_active, avatar_path').eq('id', id).maybeSingle();
    // Before the photo migration is applied, sign-in must still work.
    if (missingColumn(result.error)) result = (await this.db.from('profiles').select('id, email, full_name, role, is_active').eq('id', id).maybeSingle()) as unknown as typeof result;
    const row = check(result);
    return row ? toProfile(row as Row) : null;
  }

  /** The staff accounts (not owners), for Staff Management. */
  async staff(): Promise<Profile[]> {
    let result = await this.db.from('profiles').select('id, email, full_name, role, is_active, avatar_path').eq('role', 'staff').order('full_name');
    if (missingColumn(result.error)) result = (await this.db.from('profiles').select('id, email, full_name, role, is_active').eq('role', 'staff').order('full_name')) as unknown as typeof result;
    const rows = check(result);
    return ((rows ?? []) as Row[]).map(toProfile);
  }

  /** Saves the path of the person's new photo (null removes it). */
  async setAvatar(id: string, path: string | null): Promise<void> {
    const rows = check(await this.db.from('profiles').update({ avatar_path: path }).eq('id', id).select('id'));
    if (!rows || rows.length === 0) throw new CloudFailure('Your photo could not be saved.');
  }

  /** Only an owner may do this: the database refuses anyone else. */
  async setActive(id: string, isActive: boolean): Promise<void> {
    const rows = check(await this.db.from('profiles').update({ is_active: isActive }).eq('id', id).select('id'));
    if (!rows || rows.length === 0) throw new CloudFailure('The account could not be changed.');
  }

  /**
   * Adds a staff account (owner only). The staff-access function makes the account and emails a sign-in code; the new
   * staff member signs in with it and creates their own password. `codeSent` is false if the email could not be sent.
   */
  async addStaff(fullName: string, email: string): Promise<{ codeSent: boolean }> {
    const data = await this.callStaffAccess<{ codeSent?: boolean }>({ action: 'add', fullName, email });
    return { codeSent: data.codeSent !== false };
  }

  /** Emails a new sign-in code to a staff account (a lost code or a forgotten password). */
  async resendStaffCode(id: string): Promise<void> {
    await this.callStaffAccess({ action: 'resend', profileId: id });
  }

  private callStaffAccess<T>(body: Record<string, unknown>): Promise<T> {
    return invokeFunction<T>(this.db, 'staff-access', body);
  }

  async rename(id: string, fullName: string): Promise<void> {
    const rows = check(await this.db.from('profiles').update({ full_name: fullName }).eq('id', id).select('id'));
    if (!rows || rows.length === 0) throw new CloudFailure('Your name could not be saved.');
  }
}

const toAccount = (r: Row): MemberAccount => ({
  id: String(r.id),
  memberId: String(r.member_id),
  name: String(r.name),
  email: String(r.email),
  plan: String(r.plan),
  status: String(r.status) as MembershipStatusText,
  joinedDate: text(r.joined_date),
  expiryDate: text(r.expiry_date),
  pushToken: text(r.push_token),
  contact: text(r.contact),
  avatarPath: text(r.avatar_path),
});

/** What the member screens read. Row-Level Security limits every query to the member's own rows. */
export class MemberRepository {
  constructor(private readonly db: SupabaseClient) {}

  /** The member's new contact number (empty removes it). The front desk's copy is updated at the next desktop sync. */
  async setContact(accountId: string, contact: string): Promise<void> {
    const rows = check(await this.db.from('member_accounts').update({ contact }).eq('id', accountId).select('id'));
    if (!rows || rows.length === 0) throw new CloudFailure('Your contact number could not be saved.');
  }

  /** Saves the path of the member's new photo (null removes it). */
  async setAvatar(accountId: string, path: string | null): Promise<void> {
    const rows = check(await this.db.from('member_accounts').update({ avatar_path: path }).eq('id', accountId).select('id'));
    if (!rows || rows.length === 0) throw new CloudFailure('Your photo could not be saved.');
  }

  async accountForUser(userId: string): Promise<MemberAccount | null> {
    const base = 'id, member_id, name, email, plan, status, joined_date, expiry_date, push_token';
    let result = await this.db.from('member_accounts').select(`${base}, contact, avatar_path`).eq('user_id', userId).maybeSingle();
    // Before the photo migration is applied, sign-in must still work.
    if (missingColumn(result.error)) result = (await this.db.from('member_accounts').select(base).eq('user_id', userId).maybeSingle()) as unknown as typeof result;
    const row = check(result);
    return row ? toAccount(row as Row) : null;
  }

  /** The member's own row again, for pull-to-refresh. */
  async accountById(id: string): Promise<MemberAccount | null> {
    const row = check(
      await this.db
        .from('member_accounts')
        .select('id, member_id, name, email, plan, status, joined_date, expiry_date, push_token')
        .eq('id', id)
        .maybeSingle(),
    );
    return row ? toAccount(row as Row) : null;
  }

  async payments(accountId: string): Promise<MemberPaymentRecord[]> {
    const rows = check(
      await this.db
        .from('member_payments')
        .select('id, receipt_no, amount, plan, period_start, period_end, paid_at')
        .eq('account_id', accountId)
        .order('paid_at', { ascending: false }),
    );
    return ((rows ?? []) as Row[]).map((r) => ({
      id: String(r.id),
      receiptNo: String(r.receipt_no),
      amount: num(r.amount),
      plan: String(r.plan),
      periodStart: text(r.period_start),
      periodEnd: text(r.period_end),
      paidAt: String(r.paid_at),
    }));
  }

  async rates(): Promise<RateRow[]> {
    const rows = check(await this.db.from('rates').select('category, type, monthly, semi, daily').order('category').order('type'));
    return ((rows ?? []) as Row[]).map((r) => ({
      category: String(r.category),
      type: String(r.type),
      monthly: num(r.monthly),
      semi: num(r.semi),
      daily: num(r.daily),
    }));
  }

  async announcements(): Promise<AnnouncementRow[]> {
    const rows = check(await this.db.from('announcements').select('id, title, body, posted_at').order('posted_at', { ascending: false }));
    return ((rows ?? []) as Row[]).map((r) => ({ id: String(r.id), title: String(r.title), body: String(r.body), postedAt: String(r.posted_at) }));
  }

  /** The gym's opening hours and contact details. Null when they cannot be read (Home then leaves the card out). */
  async gymInfo(): Promise<GymInfo | null> {
    const row = check(await this.db.from('gym_info').select('hours, address, phone, email, facebook_url, note').eq('id', 1).maybeSingle()) as Row | null;
    if (!row) return null;
    return {
      hours: Array.isArray(row.hours) ? (row.hours as GymInfo['hours']) : [],
      address: String(row.address ?? ''),
      phone: String(row.phone ?? ''),
      email: String(row.email ?? ''),
      facebookUrl: String(row.facebook_url ?? ''),
      note: String(row.note ?? ''),
    };
  }

  /** The one field a member may change. */
  async savePushToken(accountId: string, token: string | null): Promise<void> {
    check(await this.db.from('member_accounts').update({ push_token: token }).eq('id', accountId));
  }
}

/**
 * A member row from the staff_members view or from the member-desk function.
 * The view has has_signed_in; the function returns the plain member_accounts row, which has user_id instead.
 */
export const toDeskMember = (r: Row): DeskMember => ({
  id: String(r.id),
  memberId: String(r.member_id),
  name: String(r.name),
  contact: text(r.contact) ?? '',
  email: text(r.email),
  plan: String(r.plan),
  status: String(r.status) as MembershipStatusText,
  joinedDate: text(r.joined_date),
  expiryDate: text(r.expiry_date),
  invitedAt: text(r.invited_at),
  hasSignedIn: 'has_signed_in' in r ? r.has_signed_in === true : r.user_id !== null && r.user_id !== undefined,
  avatarPath: text(r.avatar_path),
});

/** Members and money at the front desk: staff add and renew members, the owner's Dashboard adds the desk payments. */
export class DeskRepository {
  constructor(private readonly db: SupabaseClient) {}

  /** Every member (the staff_members view hides what staff do not need). */
  async members(): Promise<DeskMember[]> {
    const rows = await readAll((a, b) =>
      this.db
        .from('staff_members')
        .select('id, member_id, name, contact, email, plan, status, joined_date, expiry_date, invited_at, has_signed_in, avatar_path')
        .order('name')
        .order('id')
        .range(a, b),
    );
    return rows.map(toDeskMember);
  }

  /** Adds a member with the first payment. The server works out the price and the days, and hands out the numbers. */
  async addMember(input: { name: string; contact: string; email: string; plan: string; startDate?: string }): Promise<{ account: DeskMember; terms: DeskTermsResult; receiptNo: string }> {
    const data = await invokeFunction<{ account: Row; payment: Row; terms: DeskTermsResult }>(this.db, 'member-desk', { action: 'add', ...input });
    return { account: toDeskMember(data.account), terms: data.terms, receiptNo: String(data.payment.receipt_no) };
  }

  async renewMember(accountId: string, plan?: string): Promise<{ account: DeskMember; terms: DeskTermsResult; receiptNo: string }> {
    const data = await invokeFunction<{ account: Row; payment: Row; terms: DeskTermsResult }>(this.db, 'member-desk', { action: 'renew', accountId, plan });
    return { account: toDeskMember(data.account), terms: data.terms, receiptNo: String(data.payment.receipt_no) };
  }

  async setEmail(accountId: string, email: string): Promise<void> {
    await invokeFunction(this.db, 'member-desk', { action: 'setEmail', accountId, email });
  }

  /** Emails the member a sign-in code, which also makes their member-app account. */
  async invite(accountId: string): Promise<{ status: 'invited' | 'resent' }> {
    return invokeFunction(this.db, 'member-access', { action: 'invite', accountId });
  }

  /**
   * The owner's Dashboard: payments recorded at the desk since a date, as one total per day, leaving out a payment whose
   * member is already written in the logbook that day (the same rule as the desktop). Owner only: staff cannot read payments.
   */
  async paymentTotalsSince(from: string): Promise<UploadTotal[]> {
    const rows = await readAll((a, b) =>
      this.db
        .from('member_payments')
        .select('amount, paid_at, member_accounts(name)')
        .gte('paid_at', `${from}T00:00:00+08:00`)
        .order('paid_at')
        .order('id')
        .range(a, b),
    );
    const payments = rows.map((r) => ({
      date: manilaDay(String(r.paid_at)),
      amount: num(r.amount),
      memberName: String((r.member_accounts as { name?: string } | null)?.name ?? ''),
    }));
    const dates = [...new Set(payments.map((p) => p.date))];
    const names = new Map<string, string[]>();
    for (let i = 0; i < dates.length; i += 40) {
      const chunk = dates.slice(i, i + 40);
      const entries = await readAll((a, b) =>
        this.db
          .from('logbook_entries')
          .select('name, logbook_uploads!inner(date, is_synced)')
          .in('logbook_uploads.date', chunk)
          .eq('logbook_uploads.is_synced', true)
          .order('id')
          .range(a, b),
      );
      for (const e of entries) {
        const date = String((e.logbook_uploads as { date?: string } | null)?.date ?? '');
        names.set(date, [...(names.get(date) ?? []), String(e.name ?? '')]);
      }
    }
    return deskPaymentTotals(payments, names);
  }
}
