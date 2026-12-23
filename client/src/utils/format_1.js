/**
 * @layer util
 * @module format
 * @spec Shared formatting in the design's voice: "Dec 21–25", "₹5,400", "2 h", "Nov 19, 11:20"
 */
import { REQUEST_TYPE_LABELS, EXPENSE_CATEGORY_LABELS, CONDITION_FIELD_LABELS, OPERATOR_SYMBOLS } from './constants_1';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const d = (v) => (v instanceof Date ? v : new Date(v));
const pad = (n) => String(n).padStart(2, '0');

/** "Dec 21" (UTC date, as request dates are stored) */
export const shortDate = (v) => (v ? `${MONTHS[d(v).getUTCMonth()]} ${d(v).getUTCDate()}` : '—');
/** "21 Dec 2026" */
export const formatDate = (v) => (v ? `${d(v).getUTCDate()} ${MONTHS[d(v).getUTCMonth()]} ${d(v).getUTCFullYear()}` : '—');
/** "Mon 21 Dec 2026" */
export const weekdayDate = (v) => (v ? `${WEEKDAYS[d(v).getUTCDay()]} ${formatDate(v)}` : '—');
/** "Wednesday, 16 December 2026" (local) */
export const longToday = (v = new Date()) => `${WEEKDAYS_LONG[d(v).getDay()]}, ${d(v).getDate()} ${MONTHS_LONG[d(v).getMonth()]} ${d(v).getFullYear()}`;
export const monthYear = (v = new Date()) => `${MONTHS_LONG[d(v).getMonth()]} ${d(v).getFullYear()}`;
/** "Dec 16, 08:24" (local time of an event) */
export const formatDateTime = (v) => (v ? `${MONTHS[d(v).getMonth()]} ${d(v).getDate()}, ${pad(d(v).getHours())}:${pad(d(v).getMinutes())}` : '—');
/** "15 Dec 2026, 06:24" */
export const formatDateTimeLong = (v) => (v ? `${d(v).getDate()} ${MONTHS[d(v).getMonth()]} ${d(v).getFullYear()}, ${pad(d(v).getHours())}:${pad(d(v).getMinutes())}` : '—');
/** "Dec 16 · 08:24" */
export const formatDotTime = (v) => (v ? `${MONTHS[d(v).getMonth()]} ${d(v).getDate()} · ${pad(d(v).getHours())}:${pad(d(v).getMinutes())}` : '—');
export const timeOnly = (v) => (v ? `${pad(d(v).getHours())}:${pad(d(v).getMinutes())}` : '');

/** "Dec 21–25", "Dec 28 – Jan 2", "Dec 12" */
export function dateRange(start, end) {
  if (!start) return '—';
  if (!end || shortDate(start) === shortDate(end)) return shortDate(start);
  const s = d(start);
  const e = d(end);
  if (s.getUTCMonth() === e.getUTCMonth() && s.getUTCFullYear() === e.getUTCFullYear()) return `${MONTHS[s.getUTCMonth()]} ${s.getUTCDate()}–${e.getUTCDate()}`;
  return `${shortDate(start)} – ${shortDate(end)}`;
}

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
/** "₹5,400" */
export const formatAmount = (v) => (v === null || v === undefined || v === '' ? '—' : `₹${inr.format(Number(v))}`);
export const formatMoneyInput = (v) => (v === null || v === undefined || v === '' ? '' : inr.format(Number(v)));

export const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;
export const daysLabel = (n) => plural(n ?? 0, 'day');

/** Hours as "22 h", "+2 h", "45 min" */
export function hoursLabel(h) {
  if (h === null || h === undefined || Number.isNaN(h)) return '—';
  if (Math.abs(h) < 1) return `${Math.max(1, Math.round(Math.abs(h) * 60))} min`;
  return `${Math.round(Math.abs(h))} h`;
}

/** Compact age: "2 h", "21 h", "4 d", "3 w" */
export function ageLabel(v, now = Date.now()) {
  if (!v) return '';
  const mins = Math.max(0, (now - d(v).getTime()) / 60000);
  if (mins < 60) return `${Math.max(1, Math.round(mins))} min`;
  const hrs = mins / 60;
  if (hrs < 24) return `${Math.round(hrs)} h`;
  const days = hrs / 24;
  if (days < 7) return `${Math.round(days)} d`;
  return `${Math.round(days / 7)} w`;
}

/** Notification-style time: "2 h" today, "Yesterday", weekday this week, else "Nov 20" */
export function relativeDay(v, now = new Date()) {
  if (!v) return '';
  const date = d(v);
  const hrs = (now - date) / 3600000;
  if (hrs < 24 && date.getDate() === now.getDate()) return ageLabel(v, now.getTime());
  const days = Math.floor((new Date(now).setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) / 86400000);
  if (days === 1) return 'Yesterday';
  if (days < 7) return WEEKDAYS[date.getDay()];
  return `${MONTHS[date.getMonth()]} ${date.getDate()}`;
}

/** Relative time for anything under 24 h ("12 seconds ago", "3 h ago"), otherwise absolute */
export function relativeTime(v, now = Date.now()) {
  if (!v) return '';
  const secs = Math.round((now - d(v).getTime()) / 1000);
  if (secs < 60) return `${Math.max(1, secs)} seconds ago`;
  if (secs < 3600) return `${Math.round(secs / 60)} min ago`;
  if (secs < 86400) return `${Math.round(secs / 3600)} h ago`;
  return formatDateTime(v);
}

/** One-line description of a request's key data: "Dec 21–25 · 4 days" or "₹5,400 · Dec 14" */
export function requestSummary(r) {
  if (!r) return '';
  if (r.type === 'EXPENSE') return `${formatAmount(r.amount)} · ${shortDate(r.expenseDate)}`;
  return `${dateRange(r.startDate, r.endDate)} · ${daysLabel(r.days)}`;
}

/** "4 days" or "₹5,400" */
export const daysOrAmount = (r) => (r?.type === 'EXPENSE' ? formatAmount(r.amount) : daysLabel(r?.days));
/** "Dec 21–25" or the expense date */
export const requestDates = (r) => (r?.type === 'EXPENSE' ? shortDate(r.expenseDate) : dateRange(r?.startDate, r?.endDate));
/** "Leave · Dec 21–25" */
export const requestTitle = (r) => (r ? `${typeLabel(r.type)} · ${r.type === 'EXPENSE' ? formatAmount(r.amount) : dateRange(r.startDate, r.endDate)}` : '');
export const requestRef = (r) => (r?.number ? `#${r.number}` : '');
/** The id used in URLs: the short number when present */
export const requestKey = (r) => r?.number || r?.id;

export const typeLabel = (type) => REQUEST_TYPE_LABELS[type] || type;
export const categoryLabel = (c) => EXPENSE_CATEGORY_LABELS[c] || c || '';

/** "If days > 3" */
export const conditionLabel = (c) => (c ? `If ${(CONDITION_FIELD_LABELS[c.field] || c.field).toLowerCase()} ${OPERATOR_SYMBOLS[c.operator]} ${c.field === 'amount' ? formatAmount(c.value) : c.value}` : 'Always');

/** Timeout minutes as "48 h" / "30 min" */
export const timeoutLabel = (mins) => (mins === null || mins === undefined ? '—' : mins % 60 === 0 ? `${mins / 60} h` : `${mins} min`);

export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || '?';

/** "Isha R." */
export const shortName = (name = '') => {
  const [first, last] = name.split(/\s+/);
  return last ? `${first} ${last[0]}.` : first || '';
};
export const firstName = (name = '') => name.split(/\s+/)[0] || '';

/** Greeting by local hour */
export const greeting = (now = new Date()) => (now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening');

/** YYYY-MM-DD for date inputs / API */
export const toInputDate = (v) => (v ? d(v).toISOString().slice(0, 10) : '');
export const todayInput = () => new Date().toISOString().slice(0, 10);
