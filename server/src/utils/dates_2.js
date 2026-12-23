/**
 * @layer util
 * @module dates
 * @spec 2.2 Leave/WFH working-day counting and overlap checks · 3.1 cancel-before-start · 3.3 timeouts
 * Dates for leave/WFH are calendar days (UTC midnight). A request's `days` counts working days only:
 * weekends and the fixed public holidays below are skipped (the client mirrors this list).
 */
const DAY_MS = 24 * 60 * 60 * 1000;

/** Fixed-date public holidays as MM-DD (New Year, Republic Day, Independence Day, Gandhi Jayanti, Christmas) */
const HOLIDAYS = Object.freeze(['01-01', '01-26', '08-15', '10-02', '12-25']);

/** Normalise to UTC midnight */
function startOfDay(date) {
  const d = new Date(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function endOfDay(date) {
  return new Date(startOfDay(date).getTime() + DAY_MS - 1);
}

/** Inclusive calendar days between two dates */
function inclusiveDays(start, end) {
  return Math.round((startOfDay(end) - startOfDay(start)) / DAY_MS) + 1;
}

const isHoliday = (d) => HOLIDAYS.includes(startOfDay(d).toISOString().slice(5, 10));
const isWeekend = (d) => [0, 6].includes(startOfDay(d).getUTCDay());
const isWorkingDay = (d) => !isWeekend(d) && !isHoliday(d);

/** Inclusive count of working days (Mon–Fri, not a holiday) between two dates */
function workingDays(start, end) {
  let count = 0;
  for (let t = startOfDay(start).getTime(); t <= startOfDay(end).getTime(); t += DAY_MS) {
    if (isWorkingDay(new Date(t))) count += 1;
  }
  return count;
}

function timeoutToMinutes(value, unit) {
  return unit === 'HOURS' ? value * 60 : value;
}

function addMinutes(date, minutes) {
  return new Date(new Date(date).getTime() + minutes * 60 * 1000);
}

/** Monday 00:00 UTC of the week containing `date` */
function startOfWeek(date) {
  const d = startOfDay(date);
  const shift = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - shift * DAY_MS);
}

const startOfMonth = (date) => {
  const d = new Date(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
};

const startOfYear = (date) => new Date(Date.UTC(new Date(date).getUTCFullYear(), 0, 1));

const hoursBetween = (a, b) => (new Date(b) - new Date(a)) / 3600000;

module.exports = {
  DAY_MS,
  HOLIDAYS,
  startOfDay,
  endOfDay,
  inclusiveDays,
  isHoliday,
  isWeekend,
  isWorkingDay,
  workingDays,
  timeoutToMinutes,
  addMinutes,
  startOfWeek,
  startOfMonth,
  startOfYear,
  hoursBetween,
};
