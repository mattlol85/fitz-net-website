/**
 * Calendar-date helpers for Lori-Net's fridge. The API sends expiration dates as `yyyy-MM-dd`
 * with no time zone, so they are never handed to `new Date('yyyy-MM-dd')` (that reads them as
 * UTC midnight, which is the previous evening in the Americas). Everything here works on the
 * local calendar: "today" is the viewer's today.
 */

/** Items expiring within this many days (today included) are flagged as "soon". */
export const SOON_DAYS = 3;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** `yyyy-MM-dd` -> a local-midnight Date, or null if it isn't a real date. */
export function parseIsoDate(iso) {
  const match = ISO_DATE.exec(String(iso ?? ''));
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return date;
}

/** A Date -> its local calendar day as `yyyy-MM-dd`. */
export function toIsoDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Today on the viewer's calendar, `yyyy-MM-dd`. */
export function todayIso(now = new Date()) {
  return toIsoDate(now);
}

/** `iso` moved by `days` calendar days. */
export function addDays(iso, days) {
  const date = parseIsoDate(iso);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

/** Whole calendar days from `today` to `iso` (negative once expired), daylight saving safe. */
export function daysUntil(iso, today) {
  const a = parseIsoDate(today);
  const b = parseIsoDate(iso);
  return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
}

/** 'expired' (before today), 'soon' (today to SOON_DAYS away) or 'ok'. */
export function urgency(days) {
  if (days < 0) return 'expired';
  if (days <= SOON_DAYS) return 'soon';
  return 'ok';
}

/** "expired 2 days ago", "expired yesterday", "today", "tomorrow", "in 5 days". */
export function relativeLabel(days) {
  if (days < -1) return `expired ${-days} days ago`;
  if (days === -1) return 'expired yesterday';
  if (days === 0) return 'expires today';
  if (days === 1) return 'tomorrow';
  return `in ${days} days`;
}

/** `yyyy-MM-dd` -> "Wed, Dec 10" this year, "Dec 10, 2027" in another. */
export function formatDate(iso, today) {
  const date = parseIsoDate(iso);
  if (!date) return iso;
  const sameYear = date.getFullYear() === parseIsoDate(today)?.getFullYear();
  return date.toLocaleDateString(undefined, sameYear
    ? { weekday: 'short', month: 'short', day: 'numeric' }
    : { month: 'short', day: 'numeric', year: 'numeric' });
}

/** An Instant (the date added) -> its local calendar day, e.g. "Dec 9". */
export function formatAdded(instant) {
  const date = new Date(instant);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
