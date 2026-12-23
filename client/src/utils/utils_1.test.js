import * as f from './format_1';
import { linksForRole, tabsForRole, ROUTE_ROLES, homeFor } from './navigation_1';
import { toOptions, STATUS_LABELS, ACTION_LABELS } from './constants_1';
import { createValidator, rules } from './validation_1';
import { cx } from './cx_1';
import * as d from './dates_2';

describe('format (design voice)', () => {
  it('dates and ranges', () => {
    expect(f.shortDate('2026-12-21T00:00:00Z')).toBe('Dec 21');
    expect(f.formatDate('2026-12-21T00:00:00Z')).toBe('21 Dec 2026');
    expect(f.weekdayDate('2026-12-21T00:00:00Z')).toBe('Mon 21 Dec 2026');
    expect(f.dateRange('2026-12-21', '2026-12-25')).toBe('Dec 21–25');
    expect(f.dateRange('2026-12-28', '2027-01-02')).toBe('Dec 28 – Jan 2');
    expect(f.dateRange('2026-12-12', '2026-12-12')).toBe('Dec 12');
    expect(f.dateRange(null)).toBe('—');
    expect(f.shortDate(null)).toBe('—');
    expect(f.formatDateTime(null)).toBe('—');
    expect(f.formatDateTime('2026-12-16T08:24:00')).toBe('Dec 16, 08:24');
    expect(f.formatDotTime('2026-12-16T08:24:00')).toBe('Dec 16 · 08:24');
    expect(f.formatDateTimeLong('2026-12-15T06:24:00')).toBe('15 Dec 2026, 06:24');
    expect(f.timeOnly('2026-12-15T06:24:00')).toBe('06:24');
    expect(f.longToday(new Date(2026, 11, 16))).toBe('Wednesday, 16 December 2026');
    expect(f.monthYear(new Date(2026, 11, 16))).toBe('December 2026');
    expect(f.toInputDate('2026-12-16T00:00:00Z')).toBe('2026-12-16');
    expect(f.toInputDate('')).toBe('');
    expect(f.todayInput()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('amounts, plurals, hours and ages', () => {
    expect(f.formatAmount(5400)).toBe('₹5,400');
    expect(f.formatAmount(null)).toBe('—');
    expect(f.formatMoneyInput(125000)).toBe('1,25,000');
    expect(f.formatMoneyInput('')).toBe('');
    expect(f.daysLabel(1)).toBe('1 day');
    expect(f.daysLabel(4)).toBe('4 days');
    expect(f.hoursLabel(0.5)).toBe('30 min');
    expect(f.hoursLabel(22.4)).toBe('22 h');
    expect(f.hoursLabel(null)).toBe('—');
    const now = new Date('2026-12-16T12:00:00Z').getTime();
    expect(f.ageLabel('2026-12-16T11:30:00Z', now)).toBe('30 min');
    expect(f.ageLabel('2026-12-16T09:00:00Z', now)).toBe('3 h');
    expect(f.ageLabel('2026-12-13T12:00:00Z', now)).toBe('3 d');
    expect(f.ageLabel('2026-11-16T12:00:00Z', now)).toBe('4 w');
    expect(f.ageLabel(null)).toBe('');
    expect(f.relativeTime(new Date(now - 12000), now)).toBe('12 seconds ago');
    expect(f.relativeTime(new Date(now - 5 * 60000), now)).toBe('5 min ago');
    expect(f.relativeTime(new Date(now - 3 * 3600000), now)).toBe('3 h ago');
    expect(f.relativeTime(new Date(now - 3 * 86400000), now)).toMatch(/Dec 13/);
    expect(f.relativeTime(null)).toBe('');
  });

  it('relative day buckets', () => {
    const now = new Date(2026, 11, 16, 15, 0);
    expect(f.relativeDay(new Date(2026, 11, 16, 13, 0), now)).toBe('2 h');
    expect(f.relativeDay(new Date(2026, 11, 15, 9, 0), now)).toBe('Yesterday');
    expect(f.relativeDay(new Date(2026, 11, 12, 9, 0), now)).toBe('Sat');
    expect(f.relativeDay(new Date(2026, 10, 20, 9, 0), now)).toBe('Nov 20');
    expect(f.relativeDay(null)).toBe('');
  });

  it('request helpers', () => {
    const leave = { type: 'LEAVE', number: 2041, id: 'x', startDate: '2026-12-21', endDate: '2026-12-25', days: 4 };
    const exp = { type: 'EXPENSE', id: 'y', amount: 5400, expenseDate: '2026-12-14', category: 'TRAVEL' };
    expect(f.requestSummary(leave)).toBe('Dec 21–25 · 4 days');
    expect(f.requestSummary(exp)).toBe('₹5,400 · Dec 14');
    expect(f.requestSummary(null)).toBe('');
    expect(f.requestTitle(leave)).toBe('Leave · Dec 21–25');
    expect(f.requestTitle(exp)).toBe('Expense · ₹5,400');
    expect(f.requestTitle(null)).toBe('');
    expect(f.requestRef(leave)).toBe('#2041');
    expect(f.requestRef(exp)).toBe('');
    expect(f.requestKey(leave)).toBe(2041);
    expect(f.requestKey(exp)).toBe('y');
    expect(f.daysOrAmount(exp)).toBe('₹5,400');
    expect(f.requestDates(leave)).toBe('Dec 21–25');
    expect(f.requestDates(exp)).toBe('Dec 14');
    expect(f.categoryLabel('TRAVEL')).toBe('Travel');
    expect(f.categoryLabel(null)).toBe('');
    expect(f.typeLabel('WFH')).toBe('WFH');
    expect(f.conditionLabel({ field: 'days', operator: 'gt', value: 3 })).toBe('If days > 3');
    expect(f.conditionLabel({ field: 'amount', operator: 'gte', value: 5000 })).toBe('If amount ≥ ₹5,000');
    expect(f.conditionLabel(null)).toBe('Always');
    expect(f.timeoutLabel(2880)).toBe('48 h');
    expect(f.timeoutLabel(30)).toBe('30 min');
    expect(f.timeoutLabel(null)).toBe('—');
  });

  it('names and greetings', () => {
    expect(f.initials('Priya Nair')).toBe('PN');
    expect(f.initials('')).toBe('?');
    expect(f.shortName('Isha Rao')).toBe('Isha R.');
    expect(f.shortName('Cher')).toBe('Cher');
    expect(f.firstName('Alex Smith')).toBe('Alex');
    expect(f.plural(2, 'step')).toBe('2 steps');
    expect(f.greeting(new Date(2026, 0, 1, 9))).toBe('Good morning');
    expect(f.greeting(new Date(2026, 0, 1, 14))).toBe('Good afternoon');
    expect(f.greeting(new Date(2026, 0, 1, 20))).toBe('Good evening');
  });
});

describe('navigation (page access matrix)', () => {
  const labels = (role) => linksForRole(role).map((l) => l.label);
  it('top links per role', () => {
    expect(labels('EMPLOYEE')).toEqual(['Dashboard', 'My Requests', 'New Request']);
    expect(labels('MANAGER')).toEqual(['Dashboard', 'Inbox', 'My Requests', 'Delegations']);
    expect(labels('HR')).toEqual(['Dashboard', 'Inbox', 'My Requests', 'Delegations', 'All Requests', 'Audit']);
    expect(labels('ADMIN')).toEqual(['Dashboard', 'Workflows', 'Users', 'Manager Requests', 'All Requests', 'Audit']);
    expect(linksForRole(null)).toEqual([]);
  });
  it('mobile tabs and groups', () => {
    expect(tabsForRole('EMPLOYEE').map((t) => t.label)).toEqual(['Home', 'Requests', 'New', 'Alerts', 'More']);
    expect(tabsForRole('HR')[1].to).toBe('/inbox');
    expect(tabsForRole('ADMIN')[2].to).toBe('/admin/users');
    expect(ROUTE_ROLES.requester).toEqual(['EMPLOYEE', 'MANAGER', 'HR']);
    expect(homeFor()).toBe('/dashboard');
  });
});

describe('constants, validation, cx', () => {
  it('toOptions & labels', () => {
    expect(toOptions({ A: 'a' })).toEqual([{ value: 'A', label: 'a' }]);
    expect(STATUS_LABELS.SENT_BACK).toBe('Sent Back');
    expect(ACTION_LABELS.APPROVE).toBe('Approved');
  });
  it('validator returns the first failing rule per field', () => {
    const v = createValidator({ email: [rules.required('Email'), rules.email()], pw: [rules.password()], n: [rules.number('N'), rules.integer('N'), rules.min('N', 1), rules.max('N', 5)] });
    expect(v({ email: '', pw: 'Abcdef1!', n: '3' })).toEqual({ email: 'Email is required' });
    expect(v({ email: 'x', pw: 'weak', n: '9' })).toEqual({ email: 'Enter a valid email address', pw: expect.any(String), n: 'N must be at most 5' });
  });
  it('cx joins truthy classes', () => expect(cx('a', false, 'b', null)).toBe('a b'));
});

describe('working days (mirrors the server)', () => {
  it('skips weekends and fixed holidays', () => {
    expect(d.workingDays('2026-12-21', '2026-12-27')).toBe(4); // Fri 25 is a holiday, Sat/Sun skipped
    expect(d.workingDays('2026-12-26', '2026-12-27')).toBe(0);
    expect(d.workingDays('2026-12-27', '2026-12-21')).toBe(0);
    expect(d.workingDays(null, '2026-12-21')).toBe(0);
    expect(d.workingDays('bad', '2026-12-21')).toBe(0);
    expect(d.isHoliday('2027-01-26')).toBe(true);
    expect(d.isWeekend('2026-12-26')).toBe(true);
    expect(d.isWorkingDay('2026-12-22')).toBe(true);
  });
  it('overlaps, grid and helpers', () => {
    expect(d.overlaps('2026-12-21', '2026-12-23', '2026-12-23', '2026-12-30')).toBe(true);
    expect(d.overlaps('2026-12-21', '2026-12-22', '2026-12-23', '2026-12-30')).toBe(false);
    expect(d.overlapDays('2026-12-21', '2026-12-24', [{ startDate: '2026-12-23', endDate: '2026-12-30' }]).days).toBe(2);
    expect(d.overlapDays(null, null, []).days).toBe(0);
    const grid = d.monthGrid(2026, 11);
    expect(grid[0].slice(0, 1)).toEqual([null]); // Dec 1 2026 is a Tuesday
    expect(grid.flat().filter(Boolean)).toHaveLength(31);
    expect(d.iso(d.addDays('2026-12-31', 1))).toBe('2027-01-01');
    expect(d.todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
