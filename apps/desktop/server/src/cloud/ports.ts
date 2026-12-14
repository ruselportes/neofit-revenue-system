import type { DateRange } from '@neofit/core';
import type { RateRecord } from '../models';

/** What the desktop needs from the cloud. Supabase implements it; tests use a fake. */

export interface CloudUpload {
  id: string;
  date: string;
  staffId: string;
  totalEntries: number;
  totalAmount: number;
}

export interface CloudEntry {
  id: string;
  uploadId: string;
  name: string;
  amount: number | null;
  originalText: string;
  createdAt: string;
}

export interface NewCloudEntry {
  name: string;
  amount: number | null;
}

export interface ICloudLogbook {
  uploads(range: DateRange): Promise<CloudUpload[]>;
  findUpload(id: string): Promise<CloudUpload | null>;
  entriesOfUploads(uploadIds: readonly string[]): Promise<CloudEntry[]>;
  findEntry(id: string): Promise<CloudEntry | null>;
  /** The signed-in owner's id, used as the staff of pages added by hand. */
  ownerId(): Promise<string>;
  createUpload(upload: CloudUpload, entries: readonly NewCloudEntry[]): Promise<CloudEntry[]>;
  updateEntry(id: string, change: NewCloudEntry): Promise<CloudEntry>;
  deleteEntry(id: string): Promise<void>;
  updateUploadTotals(id: string, totalEntries: number, totalAmount: number): Promise<void>;
  /** Deletes the page and, with it, its entries. */
  deleteUpload(id: string): Promise<void>;
}

export interface MemberAccountRow {
  id: string;
  memberId: string;
  name: string;
  /** Null for a member who has no email address yet. */
  email: string | null;
  plan: string;
  status: string;
  joinedDate: string | null;
  expiryDate: string | null;
}

/** A member account that staff created on the phone and the desktop has not copied down yet. */
export interface DeskAccount extends MemberAccountRow {
  contact: string;
  invitedAt: string | null;
}

/** What staff entered on the phone and the desktop has not applied yet. */
export interface WaitingForDesk {
  accounts: DeskAccount[];
  payments: MemberPaymentRow[];
}

export interface MemberPaymentRow {
  id: string;
  accountId: string;
  receiptNo: string;
  amount: number;
  plan: string;
  periodStart: string | null;
  periodEnd: string | null;
  paidAt: string;
}

/**
 * A member's own change on the phone that the desktop has not applied yet (a "changed at" mark is set), or an invited
 * account whose cloud copy has no contact number yet.
 */
export interface MemberSelfChange {
  accountId: string;
  contact: string | null;
  contactChangedAt: string | null;
  avatarPath: string | null;
  avatarChangedAt: string | null;
}

export interface InviteResult {
  status: 'invited' | 'resent';
  invitedAt: string;
}

export interface ICloudMembers {
  upsertAccount(row: MemberAccountRow): Promise<void>;
  upsertPayment(row: MemberPaymentRow): Promise<void>;
  upsertRates(rates: readonly RateRecord[]): Promise<void>;
  /** `change` gives the member a new address; the cloud refuses it if `replaces` is no longer the one in use. */
  invite(accountId: string, change?: { email: string; replaces: string }): Promise<InviteResult>;
  /** Removes the member's cloud copy and sign-in account. */
  removeAccount(accountId: string): Promise<void>;
  /** Members' own changes from the phone, and accounts with no contact number. Empty before the photo migration. */
  selfChanges(): Promise<MemberSelfChange[]>;
  /** The member's photo (JPEG bytes) from the private avatars bucket. */
  downloadAvatar(path: string): Promise<Buffer>;
  /** Clears a mark, only if it still has the value read, so a newer change on the phone is not lost. */
  clearChangeMark(accountId: string, field: 'contact' | 'avatar', changedAt: string): Promise<void>;
  /** Sends the desk's contact number, unless the member has a newer one waiting to be applied. */
  publishContact(accountId: string, contact: string): Promise<void>;
  /** Members and payments that staff added on the phone, not yet copied down. Empty before the staff-members migration. */
  waitingForDesk(): Promise<WaitingForDesk>;
  /** Marks rows as copied down, so they are not read again. */
  /** `emails` holds each account's address as it was pulled: a row whose address changed since stays waiting. */
  markApplied(table: 'accounts' | 'payments', ids: readonly string[], emails?: ReadonlyMap<string, string | null>): Promise<void>;
  /** The highest member number in the cloud (7 for M-007), to give a new member a free one. */
  highestMemberNumber(): Promise<number>;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  postedAt: string;
}

export interface ICloudAnnouncements {
  list(): Promise<Announcement[]>;
  post(title: string, body: string): Promise<Announcement>;
  remove(id: string): Promise<void>;
}

/** One day of the gym's opening hours, Sunday (0) to Saturday (6). Times are "HH:MM". */
export interface GymDayHours {
  day: number;
  closed: boolean;
  open: string | null;
  close: string | null;
}

/** Opening hours and contact details shown to members. `hours` is empty until the administrator sets it. */
export interface GymInfo {
  hours: GymDayHours[];
  address: string;
  phone: string;
  email: string;
  facebookUrl: string;
  note: string;
  updatedAt: string | null;
}

export interface ICloudGymInfo {
  get(): Promise<GymInfo>;
  save(info: Omit<GymInfo, 'updatedAt'>): Promise<GymInfo>;
}

/** A staff account on the phone app (role "staff"). The owner's own account is never listed. */
export interface StaffAccount {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
}

export interface ICloudStaff {
  list(): Promise<StaffAccount[]>;
  /** Makes the account and emails a sign-in code. codeSent is false when the account was made but the email failed. */
  add(fullName: string, email: string): Promise<{ codeSent: boolean }>;
  setActive(id: string, isActive: boolean): Promise<void>;
  /** Emails a new sign-in code (a lost code or a forgotten password). */
  resendCode(id: string): Promise<void>;
}

export interface ICloud {
  readonly logbook: ICloudLogbook;
  readonly members: ICloudMembers;
  readonly announcements: ICloudAnnouncements;
  readonly gymInfo: ICloudGymInfo;
  readonly staff: ICloudStaff;
}
