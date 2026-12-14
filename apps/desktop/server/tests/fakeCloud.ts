import { randomUUID } from 'node:crypto';
import type { DateRange } from '@neofit/core';
import type {
  Announcement,
  CloudEntry,
  CloudUpload,
  ICloud,
  ICloudAnnouncements,
  ICloudGymInfo,
  ICloudStaff,
  StaffAccount,
  GymInfo,
  ICloudLogbook,
  ICloudMembers,
  InviteResult,
  MemberAccountRow,
  MemberPaymentRow,
  MemberSelfChange,
  NewCloudEntry,
} from '../src/cloud/ports';
import { CloudError, CloudUnavailableError } from '../src/errors';
import type { RateRecord } from '../src/models';

/** In-memory stand-in for Supabase. `offline = true` makes every call fail like a lost connection. */
export class FakeCloud implements ICloud {
  offline = false;
  uploadsById = new Map<string, CloudUpload>();
  entriesById = new Map<string, CloudEntry>();
  accounts = new Map<string, MemberAccountRow>();
  payments = new Map<string, MemberPaymentRow>();
  rates: RateRecord[] = [];
  invites: string[] = [];
  removed: string[] = [];
  announcementList: Announcement[] = [];
  calls = { uploads: 0 };
  private tick = 0;

  private guard(): void {
    if (this.offline) throw new CloudUnavailableError();
  }

  /** Test helper: a page as the phone would have uploaded it. */
  seedPage(date: string, rows: Array<[string, number | null]>, scanned = true): CloudUpload {
    const upload: CloudUpload = {
      id: randomUUID(),
      date,
      staffId: 'staff-1',
      totalEntries: rows.length,
      totalAmount: rows.reduce((s, [, a]) => s + (a ?? 0), 0),
    };
    this.uploadsById.set(upload.id, upload);
    for (const [name, amount] of rows) {
      const id = randomUUID();
      this.entriesById.set(id, {
        id,
        uploadId: upload.id,
        name,
        amount,
        originalText: scanned ? `${name} - ${amount ?? ''}` : '',
        createdAt: new Date(Date.UTC(2026, 10, 4, 1, 0, this.tick++)).toISOString(),
      });
    }
    return upload;
  }

  readonly logbook: ICloudLogbook = {
    uploads: async (range: DateRange) => {
      this.guard();
      this.calls.uploads++;
      return [...this.uploadsById.values()].filter((u) => u.date >= range.start && u.date <= range.end);
    },
    findUpload: async (id) => (this.guard(), this.uploadsById.get(id) ?? null),
    entriesOfUploads: async (ids) => (this.guard(), [...this.entriesById.values()].filter((e) => ids.includes(e.uploadId))),
    findEntry: async (id) => (this.guard(), this.entriesById.get(id) ?? null),
    ownerId: async () => 'owner-1',
    createUpload: async (upload: CloudUpload, entries: readonly NewCloudEntry[]) => {
      this.guard();
      this.uploadsById.set(upload.id, upload);
      return entries.map((e) => {
        const entry: CloudEntry = {
          id: randomUUID(),
          uploadId: upload.id,
          name: e.name,
          amount: e.amount,
          originalText: '',
          createdAt: new Date(Date.UTC(2026, 10, 4, 2, 0, this.tick++)).toISOString(),
        };
        this.entriesById.set(entry.id, entry);
        return entry;
      });
    },
    updateEntry: async (id, change) => {
      this.guard();
      const next = { ...this.entriesById.get(id)!, name: change.name, amount: change.amount };
      this.entriesById.set(id, next);
      return next;
    },
    deleteEntry: async (id) => (this.guard(), void this.entriesById.delete(id)),
    updateUploadTotals: async (id, totalEntries, totalAmount) => {
      this.guard();
      this.uploadsById.set(id, { ...this.uploadsById.get(id)!, totalEntries, totalAmount });
    },
    deleteUpload: async (id) => {
      this.guard();
      this.uploadsById.delete(id);
      for (const e of [...this.entriesById.values()]) if (e.uploadId === id) this.entriesById.delete(e.id);
    },
  };

  /** Rows staff made on the phone that the desktop has not applied yet (desk_applied_at is null). */
  waitingAccounts = new Set<string>();
  waitingPayments = new Set<string>();
  accountExtras = new Map<string, { contact: string; invitedAt: string | null }>();
  /** The address each invited member signs in with. */
  signInEmails = new Map<string, string>();

  readonly members: ICloudMembers = {
    upsertAccount: async (row: MemberAccountRow) => {
      this.guard();
      // member_id is unique in the cloud.
      const taken = [...this.accounts.values()].some((a) => a.memberId === row.memberId && a.id !== row.id);
      if (taken) throw new CloudError('Cloud request failed: duplicate key value violates unique constraint "member_accounts_member_id_key"');
      // Like the database: an invited member's record keeps the sign-in address, and waits for the desktop.
      const signIn = this.signInEmails.get(row.id);
      if (signIn && signIn !== row.email?.toLowerCase()) {
        this.accounts.set(row.id, { ...row, email: signIn });
        this.waitingAccounts.add(row.id);
        return;
      }
      this.accounts.set(row.id, row);
      this.waitingAccounts.delete(row.id);
    },
    upsertPayment: async (row: MemberPaymentRow) => {
      this.guard();
      this.payments.set(row.id, row);
      this.waitingPayments.delete(row.id);
    },
    waitingForDesk: async () => {
      this.guard();
      return {
        accounts: [...this.waitingAccounts].map((id) => ({ ...this.accounts.get(id)!, contact: this.accountExtras.get(id)?.contact ?? '', invitedAt: this.accountExtras.get(id)?.invitedAt ?? null })),
        payments: [...this.waitingPayments].map((id) => this.payments.get(id)!),
      };
    },
    markApplied: async (table, ids, emails) => {
      this.guard();
      for (const id of ids) {
        if (emails && (this.accounts.get(id)?.email ?? null) !== (emails.get(id) ?? null)) continue;
        (table === 'accounts' ? this.waitingAccounts : this.waitingPayments).delete(id);
      }
    },
    highestMemberNumber: async () => {
      this.guard();
      return [...this.accounts.values()].reduce((max, a) => Math.max(max, Number(/^M-(\d+)$/.exec(a.memberId)?.[1] ?? 0)), 0);
    },
    upsertRates: async (rates) => (this.guard(), void (this.rates = [...rates])),
    invite: async (accountId: string, change?: { email: string; replaces: string }) => {
      this.guard();
      const account = this.accounts.get(accountId);
      const inUse = this.signInEmails.get(accountId) ?? account?.email?.toLowerCase() ?? '';
      if (change && inUse !== change.email && inUse !== change.replaces) throw new CloudError(`This member's email was changed to ${inUse} in the meantime. Nothing was changed.`);
      const address = change?.email ?? inUse;
      if (account) this.accounts.set(accountId, { ...account, email: address });
      if (address) this.signInEmails.set(accountId, address);
      const again = this.invites.includes(accountId);
      this.invites.push(accountId);
      return { status: again ? 'resent' : 'invited', invitedAt: '2026-11-04T10:00:00.000Z' };
    },
    removeAccount: async (accountId) => {
      this.guard();
      this.removed.push(accountId);
      this.accounts.delete(accountId);
    },
    selfChanges: async (): Promise<MemberSelfChange[]> => {
      this.guard();
      return [...this.accounts.values()]
        .map((a) => ({ accountId: a.id, ...this.phone(a.id) }))
        .filter((c) => c.contactChangedAt || c.avatarChangedAt || c.contact === null);
    },
    downloadAvatar: async (path) => {
      this.guard();
      const bytes = this.avatarFiles.get(path);
      if (!bytes) throw new CloudError('Cloud request failed: Object not found');
      return bytes;
    },
    clearChangeMark: async (accountId, field, changedAt) => {
      this.guard();
      const p = this.phone(accountId);
      if (field === 'contact' && p.contactChangedAt === changedAt) p.contactChangedAt = null;
      if (field === 'avatar' && p.avatarChangedAt === changedAt) p.avatarChangedAt = null;
    },
    publishContact: async (accountId, contact) => {
      this.guard();
      const p = this.phone(accountId);
      if (!p.contactChangedAt) p.contact = contact;
    },
  };

  /** Test helper: what the member-desk function does when staff add a member on the phone (number and receipt from the cloud). */
  staffAddsMember(m: { name: string; plan: string; start: string; end: string; amount: number; email?: string | null; contact?: string; paidAt?: string }): { accountId: string; paymentId: string } {
    const next = [...this.accounts.values()].reduce((max, a) => Math.max(max, Number(/^M-(\d+)$/.exec(a.memberId)?.[1] ?? 0)), 0) + 1;
    const accountId = randomUUID();
    this.accounts.set(accountId, { id: accountId, memberId: `M-${String(next).padStart(3, '0')}`, name: m.name, email: m.email ?? null, plan: m.plan, status: 'Active', joinedDate: m.start, expiryDate: m.end });
    this.accountExtras.set(accountId, { contact: m.contact ?? '', invitedAt: null });
    this.waitingAccounts.add(accountId);
    return { accountId, paymentId: this.staffPays(accountId, { plan: m.plan, start: m.start, end: m.end, amount: m.amount, paidAt: m.paidAt }) };
  }

  /** Test helper: a member changing their own email address in the app. */
  memberChangesEmail(accountId: string, email: string): void {
    this.signInEmails.set(accountId, email);
    this.accounts.set(accountId, { ...this.accounts.get(accountId)!, email });
    this.waitingAccounts.add(accountId);
  }

  /** Test helper: a staff renewal (the function moves the account's plan and end date and adds a payment). */
  staffRenews(accountId: string, r: { plan: string; start: string; end: string; amount: number; paidAt?: string }): string {
    const account = this.accounts.get(accountId)!;
    this.accounts.set(accountId, { ...account, plan: r.plan, expiryDate: r.end });
    this.waitingAccounts.add(accountId);
    return this.staffPays(accountId, r);
  }

  private staffPays(accountId: string, r: { plan: string; start: string; end: string; amount: number; paidAt?: string }): string {
    const id = randomUUID();
    const n = [...this.payments.values()].filter((p) => p.receiptNo.includes('-S')).length + 1;
    this.payments.set(id, { id, accountId, receiptNo: `2026-1212-S${String(n).padStart(2, '0')}`, amount: r.amount, plan: r.plan, periodStart: r.start, periodEnd: r.end, paidAt: r.paidAt ?? '2026-12-12T02:00:00.000Z' });
    this.waitingPayments.add(id);
    return id;
  }

  /** The cloud-only columns of member_accounts (what the member changes on the phone). */
  phoneSide = new Map<string, Omit<MemberSelfChange, 'accountId'>>();
  avatarFiles = new Map<string, Buffer>();
  private phone(accountId: string): Omit<MemberSelfChange, 'accountId'> {
    let p = this.phoneSide.get(accountId);
    if (!p) this.phoneSide.set(accountId, (p = { contact: null, contactChangedAt: null, avatarPath: null, avatarChangedAt: null }));
    return p;
  }

  /** Test helper: what the member saves on the phone (the database trigger sets the marks). */
  memberEdits(accountId: string, change: { contact?: string; photo?: Buffer | null }, at = '2026-12-05T10:00:00.000Z'): void {
    const p = this.phone(accountId);
    if (change.contact !== undefined) Object.assign(p, { contact: change.contact, contactChangedAt: at });
    if (change.photo !== undefined) {
      const path = change.photo ? `${accountId}/${at}.jpg` : null;
      if (path && change.photo) this.avatarFiles.set(path, change.photo);
      Object.assign(p, { avatarPath: path, avatarChangedAt: at });
    }
  }

  readonly announcements: ICloudAnnouncements = {
    list: async () => (this.guard(), [...this.announcementList].reverse()),
    post: async (title, body) => {
      this.guard();
      const a: Announcement = { id: randomUUID(), title, body, postedAt: '2026-11-04T10:00:00.000Z' };
      this.announcementList.push(a);
      return a;
    },
    remove: async (id) => (this.guard(), void (this.announcementList = this.announcementList.filter((a) => a.id !== id))),
  };

  staffList: StaffAccount[] = [];
  /** Emails a test asks to be "in use" already, as the staff-access function would refuse them. */
  takenEmails = new Set<string>();
  codesSent: string[] = [];

  readonly staff: ICloudStaff = {
    list: async () => (this.guard(), [...this.staffList].sort((a, b) => a.fullName.localeCompare(b.fullName))),
    add: async (fullName, email) => {
      this.guard();
      if (this.takenEmails.has(email) || this.staffList.some((s) => s.email === email)) {
        throw new CloudError('That email address already has a staff or owner account.');
      }
      this.staffList.push({ id: randomUUID(), email, fullName, isActive: true });
      this.codesSent.push(email);
      return { codeSent: true };
    },
    setActive: async (id, isActive) => {
      this.guard();
      const s = this.staffList.find((x) => x.id === id);
      if (!s) throw new CloudError('Staff account not found.');
      s.isActive = isActive;
    },
    resendCode: async (id) => {
      this.guard();
      const s = this.staffList.find((x) => x.id === id);
      if (!s) throw new CloudError('Staff account not found.');
      this.codesSent.push(s.email);
    },
  };

  gym: GymInfo = { hours: [], address: '', phone: '', email: '', facebookUrl: '', note: '', updatedAt: null };

  readonly gymInfo: ICloudGymInfo = {
    get: async () => (this.guard(), this.gym),
    save: async (info) => {
      this.guard();
      this.gym = { ...info, updatedAt: '2026-11-04T10:00:00.000Z' };
      return this.gym;
    },
  };
}
