import type { ReviewSession } from '@neofit/core';

export type AuthStackParams = {
  Login: undefined;
  /** step 'email' opens straight on the email code (from the staff sign-in screen). */
  MemberLogin: { step?: 'email' } | undefined;
};

export type ScanStackParams = {
  Camera: undefined;
  Review: { imageUri: string; date: string };
  Success: { date: string; count: number; total: number; outcome: 'synced' | 'queued'; savedAt: string };
};

export type StaffMembersParams = {
  MemberList: undefined;
  MemberDetail: { member: import('../cloud/types').DeskMember };
  AddMember: undefined;
};

export type OwnerHistoryParams = {
  OwnerHistory: undefined;
  UploadDetail: { uploadId: string; date: string; staffName: string | null; total: number; entries: number; savedAt: string; synced: boolean };
};

export type MemberStackParams = {
  MemberTabs: undefined;
  Receipt: { paymentId: string };
  Notifications: undefined;
};

export type MemberTabParams = {
  Home: undefined;
  Payments: undefined;
  Rates: undefined;
  Account: undefined;
};

export type { ReviewSession };
