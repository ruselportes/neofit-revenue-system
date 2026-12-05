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

  readonly members: ICloudMembers = {
    upsertAccount: async (row: MemberAccountRow) => (this.guard(), void this.accounts.set(row.id, row)),
    upsertPayment: async (row: MemberPaymentRow) => (this.guard(), void this.payments.set(row.id, row)),
    upsertRates: async (rates) => (this.guard(), void (this.rates = [...rates])),
    invite: async (accountId): Promise<InviteResult> => {
      this.guard();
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
