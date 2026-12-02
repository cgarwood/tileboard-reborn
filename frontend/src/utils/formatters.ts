import { date } from 'quasar';

// Shared date/time formatters in the browser's default locale. Building an Intl.DateTimeFormat is
// expensive (toLocaleDateString/toLocaleTimeString with options builds a new one per call), so
// render paths should use these instead.

/** "3:45 PM" */
export const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
});

/** "03:45 PM" */
export const time2DigitFormat = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
});

/** "3 PM" */
export const hourFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric' });

/** "Tue" */
export const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short' });

/** "Tue, Sep 29" */
export const shortDateFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
});

/** Local calendar date as "2026-09-29" (comparable as a string). */
export function localDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** "Tuesday, September 29" */
export const longDateFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});

/** "Sep 29" */
export const monthDayFormat = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
});

/**
 * "just now", "5 min ago", "3:45 PM" (earlier today) or "Sep 29, 3:45 PM". Callers that show it
 * should read useMinuteClock() so it stays current.
 */
export function formatTimeAgo(time: number, now = Date.now()): string {
  const minutes = Math.floor((now - time) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const d = new Date(time);
  const clock = timeFormat.format(d);
  return localDateStr(d) === localDateStr(new Date(now))
    ? clock
    : `${monthDayFormat.format(d)}, ${clock}`;
}

/** A weather alert's expiry: "3:45PM Tuesday, September 29th". */
export function formatAlertExpiry(expires: string): string {
  return date.formatDate(new Date(expires), 'h:mma dddd, MMMM Do');
}
