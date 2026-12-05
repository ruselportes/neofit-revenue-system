import { dateOfIso } from './format';

/** One day of the gym's opening hours, Sunday (0) to Saturday (6). Times are "HH:MM", 24-hour. */
export interface GymDayHours {
  day: number;
  closed: boolean;
  open: string | null;
  close: string | null;
}

/** Opening hours and contact details set by the administrator. `hours` is empty until they are set. */
export interface GymInfo {
  hours: GymDayHours[];
  address: string;
  phone: string;
  email: string;
  facebookUrl: string;
  note: string;
}

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "06:00" becomes "6:00 AM", "21:30" becomes "9:30 PM". */
export function timeText(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h! < 12 ? 'AM' : 'PM';
  const hour = h! % 12 === 0 ? 12 : h! % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** "6:00 AM – 9:00 PM", or "Closed". */
export function dayHoursText(h: GymDayHours | undefined): string {
  if (!h || h.closed || !h.open || !h.close) return 'Closed';
  return `${timeText(h.open)} – ${timeText(h.close)}`;
}

export type OpenStatus =
  | { state: 'unset' }
  | { state: 'open'; until: string }
  | { state: 'closed'; next: string | null };

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h! * 60 + m!;
};

/**
 * Whether the gym is open at `now` (the phone's own clock). With no hours set it says so, rather than "Closed now",
 * because the administrator has simply not filled them in yet. When closed it gives the next opening, such as
 * "today at 6:00 AM" or "Monday at 6:00 AM".
 */
export function openStatus(hours: GymDayHours[], now: Date): OpenStatus {
  if (hours.length !== 7) return { state: 'unset' };
  const day = now.getDay();
  const at = now.getHours() * 60 + now.getMinutes();
  const today = hours.find((h) => h.day === day);
  if (today && !today.closed && today.open && today.close && at >= minutes(today.open) && at < minutes(today.close)) {
    return { state: 'open', until: timeText(today.close) };
  }
  if (today && !today.closed && today.open && at < minutes(today.open)) return { state: 'closed', next: `today at ${timeText(today.open)}` };
  for (let step = 1; step <= 7; step++) {
    const next = hours.find((h) => h.day === (day + step) % 7);
    if (next && !next.closed && next.open) {
      return { state: 'closed', next: `${step === 1 ? 'tomorrow' : DAY_NAMES[next.day]} at ${timeText(next.open)}` };
    }
  }
  return { state: 'closed', next: null };
}

/**
 * How many notifications the bell counts: announcements posted after the member last opened the list, plus the plan
 * warning when there is one and the list has not been opened today. "Today" is the phone's own date, so the time of the
 * last look is read in local time, not as the UTC date it is stored in.
 */
export function unreadCount(postedAt: string[], lastSeen: string | null, hasPlanWarning: boolean, today: string): number {
  const fresh = postedAt.filter((p) => lastSeen === null || p > lastSeen).length;
  const warningUnread = hasPlanWarning && (lastSeen === null || dateOfIso(lastSeen) < today);
  return fresh + (warningUnread ? 1 : 0);
}

/** Where the time the member last opened the notifications is kept, per account. */
export const seenKey = (accountId: string) => `neofit_notices_seen_${accountId}`;
