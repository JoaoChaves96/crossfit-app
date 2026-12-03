/**
 * Date/time formatting helpers for class schedule data.
 *
 * The backend exposes wall-clock values for the gym's local timezone:
 *   - `scheduledDate`: "YYYY-MM-DD"   (e.g. "2026-08-03")
 *   - `scheduledTime`: "HH:mm[:ss]"   (e.g. "09:00:00")
 *   - `duration`:      minutes        (e.g. 60)
 *
 * These are NOT UTC instants. Constructing a Date from the raw string
 * (`new Date("2026-08-03")`) parses as UTC midnight and can shift the day in
 * negative-offset timezones. Every helper here parses the strings manually and
 * only uses `Date` for weekday lookup via the local-time constructor
 * (`new Date(year, monthIndex, day)`), which never applies a timezone shift.
 */

import i18n from '@/i18n';

// Keys into the `datetime.*` locale block; the visible names live in the locale files.
const WEEKDAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
const MONTH_KEYS = [
  'jan', 'feb', 'mar', 'apr', 'may', 'jun',
  'jul', 'aug', 'sep', 'oct', 'nov', 'dec',
] as const;

const MINUTES_PER_DAY = 24 * 60;

/** Parsed date parts from a "YYYY-MM-DD" string, or null if malformed. */
function parseDate(date: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

/** Parsed hour/minute from a "HH:mm" or "HH:mm:ss" string, or null if malformed. */
function parseTime(time: string): { hours: number; minutes: number } | null {
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(time.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return { hours, minutes };
}

/** The short weekday label ("Mon") for a parsed date, using local-time lookup. */
function weekdayShort(year: number, month: number, day: number): string {
  return i18n.t(`datetime.weekdayShort.${WEEKDAY_KEYS[new Date(year, month - 1, day).getDay()]}`);
}

function monthShort(month: number): string {
  return i18n.t(`datetime.monthShort.${MONTH_KEYS[month - 1]}`);
}

/** Clock in the active locale's own convention (24h for pt-PT), via Intl. */
function localeClock(hours: number, minutes: number): string {
  return new Intl.DateTimeFormat(i18n.language, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(2000, 0, 1, hours, minutes)));
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Trims a time string to "HH:mm" (drops seconds).
 * "09:00:00" → "09:00". Returns the input unchanged if it can't be parsed.
 */
export function trimTime(time: string): string {
  const parsed = parseTime(time);
  if (!parsed) return time;
  return `${pad2(parsed.hours)}:${pad2(parsed.minutes)}`;
}

/**
 * Formats a start time + duration as a 24h clock range with an en dash.
 * ("09:00:00", 60) → "09:00 – 10:00".
 * End times past midnight wrap the clock (they don't overflow past 24h).
 * Returns "" if the time can't be parsed.
 */
export function formatTimeRange(time: string, duration: number): string {
  const parsed = parseTime(time);
  if (!parsed) return '';
  const startMinutes = parsed.hours * 60 + parsed.minutes;
  const safeDuration = Number.isFinite(duration) && duration > 0 ? Math.round(duration) : 0;
  const endTotal = ((startMinutes + safeDuration) % MINUTES_PER_DAY + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const start = `${pad2(parsed.hours)}:${pad2(parsed.minutes)}`;
  const end = `${pad2(Math.floor(endTotal / 60))}:${pad2(endTotal % 60)}`;
  return `${start} – ${end}`;
}

/**
 * Formats a time of day for display. English: 12h clock with meridiem
 * ("06:00:00" → "06:00 AM"; "13:30" → "01:30 PM"); other locales use their own
 * convention via Intl (pt-PT: "13:30"). Returns "" if the time can't be parsed.
 */
export function formatTime12h(time: string): string {
  const parsed = parseTime(time);
  if (!parsed) return '';
  if (i18n.language !== 'en') return localeClock(parsed.hours, parsed.minutes);
  const meridiem = parsed.hours < 12 ? 'AM' : 'PM';
  const hour12 = parsed.hours % 12 === 0 ? 12 : parsed.hours % 12;
  return `${pad2(hour12)}:${pad2(parsed.minutes)} ${meridiem}`;
}

/**
 * Unpadded variant of formatTime12h for running text: "9:00 AM" in English,
 * the locale's own clock elsewhere. Returns "" if the time can't be parsed.
 */
export function formatTimeOfDay(time: string): string {
  const parsed = parseTime(time);
  if (!parsed) return '';
  if (i18n.language !== 'en') return localeClock(parsed.hours, parsed.minutes);
  const period = parsed.hours >= 12 ? 'PM' : 'AM';
  const displayHour = parsed.hours % 12 === 0 ? 12 : parsed.hours % 12;
  return `${displayHour}:${pad2(parsed.minutes)} ${period}`;
}

/**
 * Compact short date: "Mon, Apr 21" (English), "Seg, 21 abr" order per locale.
 * Returns "" if the date can't be parsed.
 */
export function formatShortDate(date: string): string {
  const parsed = parseDate(date);
  if (!parsed) return '';
  const weekday = weekdayShort(parsed.year, parsed.month, parsed.day);
  return i18n.t('datetime.shortDate', { weekday, month: monthShort(parsed.month), day: parsed.day });
}

/**
 * Compact day-month short date: "Mon 4 May".
 * Returns "" if the date can't be parsed.
 */
export function formatDayMonth(date: string): string {
  const parsed = parseDate(date);
  if (!parsed) return '';
  const weekday = weekdayShort(parsed.year, parsed.month, parsed.day);
  return i18n.t('datetime.dayMonth', { weekday, month: monthShort(parsed.month), day: parsed.day });
}

/** "Monday 4 May" with the full weekday name. Returns "" if the date can't be parsed. */
export function formatLongDayMonth(date: string): string {
  const parsed = parseDate(date);
  if (!parsed) return '';
  const weekday = i18n.t(
    `datetime.weekdayLong.${WEEKDAY_KEYS[new Date(parsed.year, parsed.month - 1, parsed.day).getDay()]}`,
  );
  return i18n.t('datetime.dayMonth', { weekday, month: monthShort(parsed.month), day: parsed.day });
}

/** "Mon 4 May · 09:00" — a class's wall-clock date and start time. */
export function formatDayMonthTime(date: string, time: string): string {
  return `${formatDayMonth(date)} · ${trimTime(time)}`;
}

/**
 * Today's calendar day ("YYYY-MM-DD") in the given IANA zone. Class dates are
 * wall-clock in the gym's zone, so "today" for the schedule is the gym's today,
 * not the device's.
 */
export function todayInZone(timeZone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}
