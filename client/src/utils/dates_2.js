/**
 * @layer util
 * @module dates
 * @spec 2.2 Working days ("Weekends and holidays are skipped"), calendar grid, overlap detection.
 *       Mirrors server/src/utils/dates_2.js so the form shows exactly what the server will count.
 */
export const DAY_MS = 86400000;

/** Fixed-date public holidays as MM-DD (same list as the server) */
export const HOLIDAYS = ['01-01', '01-26', '08-15', '10-02', '12-25'];

/** Parses YYYY-MM-DD (or any date) to UTC midnight */
export const utcDay = (v) => {
  const x = new Date(v);
  return new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()));
};
export const iso = (v) => utcDay(v).toISOString().slice(0, 10);
export const addDays = (v, n) => new Date(utcDay(v).getTime() + n * DAY_MS);

export const isHoliday = (v) => HOLIDAYS.includes(iso(v).slice(5));
export const isWeekend = (v) => [0, 6].includes(utcDay(v).getUTCDay());
export const isWorkingDay = (v) => !isWeekend(v) && !isHoliday(v);

/** Inclusive count of working days between two dates (0 when either is missing or out of order) */
export function workingDays(start, end) {
  if (!start || !end) return 0;
  const s = utcDay(start).getTime();
  const e = utcDay(end).getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 0;
  let n = 0;
  for (let t = s; t <= e; t += DAY_MS) if (isWorkingDay(new Date(t))) n += 1;
  return n;
}

/** Ranges overlap (inclusive) */
export const overlaps = (aStart, aEnd, bStart, bEnd) => utcDay(aStart) <= utcDay(bEnd) && utcDay(aEnd) >= utcDay(bStart);

/** Working days of [start,end] that fall inside any of `ranges` */
export function overlapDays(start, end, ranges) {
  if (!start || !end) return { days: 0, first: null, last: null };
  let days = 0;
  let first = null;
  let last = null;
  for (let t = utcDay(start).getTime(); t <= utcDay(end).getTime(); t += DAY_MS) {
    const day = new Date(t);
    if (ranges.some((r) => overlaps(day, day, r.startDate, r.endDate))) {
      days += 1;
      first = first || day;
      last = day;
    }
  }
  return { days, first, last };
}

/** Weeks (Mon-first) of a month: arrays of 7 cells, null outside the month */
export function monthGrid(year, month) {
  const first = new Date(Date.UTC(year, month, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => new Date(Date.UTC(year, month, i + 1)))];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const todayIso = () => iso(new Date());
