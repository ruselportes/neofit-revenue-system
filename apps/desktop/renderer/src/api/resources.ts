import type { ApiClient } from './ApiClient';
import type {
  Announcement,
  GymInfo,
  StaffAccount,
  DayTotal,
  LogbookDay,
  LogbookRow,
  Member,
  MemberInput,
  MemberSummary,
  Payment,
  Rate,
  RevenueReport,
  Session,
  SessionWithKey,
} from './types';

/** One class per area of the API, so views never build URLs themselves. */
export class AuthApi {
  constructor(private readonly http: ApiClient) {}

  needsSetup(): Promise<{ needsSetup: boolean }> {
    return this.http.get('/api/setup/status');
  }
  /** `remember` is "Keep me signed in": the login then lasts 30 days instead of 24 hours. */
  login(email: string, password: string, remember = false): Promise<Session> {
    return this.http.post('/api/login', { email, password, remember });
  }
  setup(email: string, password: string, remember = false): Promise<SessionWithKey> {
    return this.http.post('/api/setup', { email, password, remember });
  }
  /** Forgot password: the recovery key sets a new password and is replaced by a new key. */
  resetPassword(email: string, recoveryKey: string, newPassword: string, remember = false): Promise<SessionWithKey> {
    return this.http.post('/api/reset-password', { email, recoveryKey, newPassword, remember });
  }
  /** Forgot password, by email: sends a code to the gym owner's email (needs the internet). */
  requestEmailReset(email: string): Promise<void> {
    return this.http.post('/api/email-reset/request', { email });
  }
  /** The owner's code sets a new password for this computer's administrator account and signs in. */
  verifyEmailReset(email: string, code: string, newPassword: string, remember = false): Promise<Session> {
    return this.http.post('/api/email-reset/verify', { email, code, newPassword, remember });
  }
  /** The app opened with a saved login: who it is, and a renewed token. Refused (401) when the login has ended. */
  session(): Promise<Session> {
    return this.http.get('/api/session');
  }
  /** Sign out: every saved login of this person stops working. */
  logout(): Promise<void> {
    return this.http.post('/api/logout', {});
  }
  /** Makes a new recovery key for the signed-in administrator (the old one stops working). */
  newRecoveryKey(password: string): Promise<{ recoveryKey: string }> {
    return this.http.post('/api/recovery-key', { password });
  }
}

export class MembersApi {
  constructor(private readonly http: ApiClient) {}

  list(): Promise<Member[]> {
    return this.http.get('/api/members');
  }
  /** One member with the full photo (the list leaves large photos out). */
  get(id: number): Promise<Member> {
    return this.http.get(`/api/members/${id}`);
  }
  summary(): Promise<MemberSummary> {
    return this.http.get('/api/members/summary');
  }
  payments(id: number): Promise<Payment[]> {
    return this.http.get(`/api/members/${id}/payments`);
  }
  create(input: MemberInput): Promise<{ member: Member; payment: Payment }> {
    return this.http.post('/api/members', input);
  }
  /** `replaces` is the email the form showed, so a change made meanwhile is not overwritten. */
  update(id: number, input: Partial<MemberInput> & { replaces?: string }): Promise<Member> {
    return this.http.put(`/api/members/${id}`, input);
  }
  /** `expectedExpiry` is the end date the screen showed: if the member was renewed since, the server refuses (409) instead of renewing twice. */
  renew(id: number, input: { plan?: string; amount?: number; expectedExpiry?: string | null } = {}): Promise<{ member: Member; payment: Payment }> {
    return this.http.post(`/api/members/${id}/renew`, input);
  }
  remove(id: number): Promise<void> {
    return this.http.delete(`/api/members/${id}`);
  }
}

export class RatesApi {
  constructor(private readonly http: ApiClient) {}

  list(): Promise<Rate[]> {
    return this.http.get('/api/rates');
  }
  save(rates: Rate[]): Promise<Rate[]> {
    return this.http.put('/api/rates', { rates });
  }
  reset(): Promise<Rate[]> {
    return this.http.post('/api/rates/reset');
  }
}

export class RevenueApi {
  constructor(private readonly http: ApiClient) {}

  month(year: number, month: number): Promise<RevenueReport> {
    return this.http.get(`/api/revenue?year=${year}&month=${month}`);
  }
  /** The month's report as a Word file. */
  report(year: number, month: number): Promise<Blob> {
    return this.http.download(`/api/revenue/report?year=${year}&month=${month}`);
  }
}

/** Features that need the cloud connection. Each call fails with a clear message when it is not set up. */
export class CloudApi {
  constructor(private readonly http: ApiClient) {}

  status(): Promise<{ configured: boolean }> {
    return this.http.get('/api/cloud/status');
  }
  /** `replaces` is the address shown when a new one was typed, so a change made meanwhile is not overwritten. */
  invite(memberId: number, email?: string, replaces?: string): Promise<{ member: Member; status: 'invited' | 'resent' }> {
    return this.http.post(`/api/members/${memberId}/invite`, email ? { email, replaces } : {});
  }

  gymInfo(): Promise<GymInfo> {
    return this.http.get('/api/gym-info');
  }
  saveGymInfo(info: Omit<GymInfo, 'updatedAt'>): Promise<GymInfo> {
    return this.http.put('/api/gym-info', info);
  }
  staff(): Promise<StaffAccount[]> {
    return this.http.get('/api/staff');
  }
  addStaff(fullName: string, email: string): Promise<{ codeSent: boolean }> {
    return this.http.post('/api/staff', { fullName, email });
  }
  setStaffActive(id: string, isActive: boolean): Promise<void> {
    return this.http.put(`/api/staff/${id}/active`, { isActive });
  }
  sendStaffCode(id: string): Promise<void> {
    return this.http.post(`/api/staff/${id}/code`, {});
  }
  announcements(): Promise<Announcement[]> {
    return this.http.get('/api/announcements');
  }
  postAnnouncement(title: string, body: string): Promise<Announcement> {
    return this.http.post('/api/announcements', { title, body });
  }
  removeAnnouncement(id: string): Promise<void> {
    return this.http.delete(`/api/announcements/${id}`);
  }

  logbookDay(date: string): Promise<LogbookDay> {
    return this.http.get(`/api/logbook?date=${date}`);
  }
  logbookTotals(year: number, month: number): Promise<DayTotal[]> {
    return this.http.get(`/api/logbook/totals?year=${year}&month=${month}`);
  }
  addLogbookEntries(date: string, entries: Array<{ name: string; amount?: number }>): Promise<LogbookDay> {
    return this.http.post('/api/logbook/entries', { date, entries });
  }
  updateLogbookEntry(id: string, entry: { name: string; amount?: number }): Promise<LogbookRow> {
    return this.http.put(`/api/logbook/entries/${id}`, entry);
  }
  deleteLogbookEntry(id: string): Promise<void> {
    return this.http.delete(`/api/logbook/entries/${id}`);
  }
  deleteLogbookDate(date: string): Promise<void> {
    return this.http.delete(`/api/logbook?date=${date}`);
  }
}

/** Everything the views need, built once from one client. */
export class Api {
  readonly auth: AuthApi;
  readonly members: MembersApi;
  readonly rates: RatesApi;
  readonly revenue: RevenueApi;
  readonly cloud: CloudApi;

  constructor(readonly http: ApiClient) {
    this.cloud = new CloudApi(http);
    this.auth = new AuthApi(http);
    this.members = new MembersApi(http);
    this.rates = new RatesApi(http);
    this.revenue = new RevenueApi(http);
  }
}
