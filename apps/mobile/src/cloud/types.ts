/** Rows as the screens use them (camelCase), mapped from the database in the repositories. */

export type Role = 'staff' | 'owner';

export interface Profile {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  isActive: boolean;
  /** Path of the profile photo in the private "avatars" storage bucket, or null. */
  avatarPath?: string | null;
}

export interface UploadSummary {
  id: string;
  /** Logbook date, YYYY-MM-DD. */
  date: string;
  staffId: string;
  staffName: string | null;
  totalEntries: number;
  totalAmount: number;
  createdAt: string;
  isSynced: boolean;
}

export interface EntryRow {
  id: string;
  name: string;
  amount: number | null;
  isDuplicate: boolean;
}

export type MembershipStatusText = 'Active' | 'Expiring Soon' | 'Expired' | 'Pending';

export interface MemberAccount {
  id: string;
  memberId: string;
  name: string;
  email: string;
  plan: string;
  status: MembershipStatusText;
  joinedDate: string | null;
  expiryDate: string | null;
  pushToken: string | null;
  /** The contact number: the desktop's, or the one the member last saved on the phone. */
  contact?: string | null;
  avatarPath?: string | null;
}

export interface MemberPaymentRecord {
  id: string;
  receiptNo: string;
  amount: number;
  plan: string;
  periodStart: string | null;
  periodEnd: string | null;
  paidAt: string;
}

export interface RateRow {
  category: string;
  type: string;
  monthly: number;
  semi: number;
  daily: number;
}

export interface AnnouncementRow {
  id: string;
  title: string;
  body: string;
  postedAt: string;
}

/** A member as staff see them on the phone (the staff_members view: no sign-in ids, no push tokens). */
export interface DeskMember {
  id: string;
  memberId: string;
  name: string;
  contact: string;
  email: string | null;
  plan: string;
  status: MembershipStatusText;
  joinedDate: string | null;
  expiryDate: string | null;
  invitedAt: string | null;
  /** The member has signed in to the member app at least once. */
  hasSignedIn: boolean;
  /** Path of the member's own photo in the private photo store, if they added one. */
  avatarPath: string | null;
}

/** What the member-desk function answers after adding or renewing: the price and days it worked out. */
export interface DeskTermsResult {
  plan: string;
  amount: number;
  start: string;
  end: string;
  status: MembershipStatusText;
}
