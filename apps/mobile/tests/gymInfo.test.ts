import { describe, expect, it } from 'vitest';
import { dayHoursText, openStatus, timeText, unreadCount, type GymDayHours } from '../src/gymInfo';

// Sunday closed, Monday to Saturday 6:00 AM to 9:00 PM.
const week: GymDayHours[] = Array.from({ length: 7 }, (_, day) =>
  day === 0 ? { day, closed: true, open: null, close: null } : { day, closed: false, open: '06:00', close: '21:00' },
);
// 2026-12-07 is a Monday.
const at = (date: string, hhmm: string) => new Date(`${date}T${hhmm}:00`);

describe('gym hours', () => {
  it('writes times the way people read them', () => {
    expect(timeText('06:00')).toBe('6:00 AM');
    expect(timeText('12:00')).toBe('12:00 PM');
    expect(timeText('00:30')).toBe('12:30 AM');
    expect(timeText('21:30')).toBe('9:30 PM');
    expect(dayHoursText(week[1])).toBe('6:00 AM – 9:00 PM');
    expect(dayHoursText(week[0])).toBe('Closed');
  });

  it('is open during the hours, until the closing time', () => {
    expect(openStatus(week, at('2026-12-07', '10:00'))).toEqual({ state: 'open', until: '9:00 PM' });
    expect(openStatus(week, at('2026-12-07', '06:00')).state).toBe('open');
    expect(openStatus(week, at('2026-12-07', '21:00')).state).toBe('closed');
  });

  it('gives the next opening when closed', () => {
    expect(openStatus(week, at('2026-12-07', '05:00'))).toEqual({ state: 'closed', next: 'today at 6:00 AM' });
    expect(openStatus(week, at('2026-12-07', '22:00'))).toEqual({ state: 'closed', next: 'tomorrow at 6:00 AM' });
    // Saturday night: Sunday is closed, so Monday is next.
    expect(openStatus(week, at('2026-12-12', '22:00'))).toEqual({ state: 'closed', next: 'Monday at 6:00 AM' });
  });

  it('says the hours are not set rather than "closed" when the admin has not filled them in', () => {
    expect(openStatus([], at('2026-12-07', '10:00'))).toEqual({ state: 'unset' });
  });
});

describe('the notification bell count', () => {
  const posted = ['2026-12-01T03:00:00.000Z', '2026-12-05T03:00:00.000Z'];
  it('counts everything before the list was ever opened', () => {
    expect(unreadCount(posted, null, true, '2026-12-07')).toBe(3);
  });
  it('counts only announcements posted after the last look', () => {
    expect(unreadCount(posted, '2026-12-03T00:00:00.000Z', false, '2026-12-07')).toBe(1);
  });
  it("reads the last look in the phone's own date, not the UTC date it is stored in", () => {
    // Seen at 7:00 AM on Dec 7 in local time; stored in UTC this can read as Dec 6.
    const seen = new Date(2026, 11, 7, 7, 0).toISOString();
    expect(unreadCount([], seen, true, '2026-12-07')).toBe(0);
    expect(unreadCount([], seen, true, '2026-12-08')).toBe(1);
  });

  it('counts the plan warning again on a new day, not on the same day', () => {
    expect(unreadCount([], '2026-12-07T01:00:00.000Z', true, '2026-12-07')).toBe(0);
    expect(unreadCount([], '2026-12-06T01:00:00.000Z', true, '2026-12-07')).toBe(1);
  });
});
