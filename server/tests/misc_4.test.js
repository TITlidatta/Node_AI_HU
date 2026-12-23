const mongoose = require('mongoose');
const { api, useDb, makeOrg, makeWorkflows, leave } = require('./helpers');
const { parsePagination } = require('../src/utils/pagination_2');
const { inclusiveDays, workingDays, timeoutToMinutes, endOfDay, startOfWeek, isHoliday } = require('../src/utils/dates_2');
const { hashPassword, verifyPassword } = require('../src/utils/password_1');
const { normalise } = require('../src/middleware/errorHandler_1');
const AppError = require('../src/utils/AppError_1');

useDb();

describe('utils', () => {
  it('parses pagination with bounds and sort whitelist', () => {
    const p = parsePagination({ page: '3', size: '500', sort: 'name,desc' }, { allowedSort: ['name'] });
    expect(p).toMatchObject({ page: 3, size: 100, skip: 200, sortLabel: 'name,desc' });
    expect(parsePagination({}, { allowedSort: ['createdAt'] })).toMatchObject({ page: 1, size: 10 });
    expect(() => parsePagination({ sort: 'x' }, { allowedSort: ['name'] })).toThrow(AppError);
  });
  it('counts inclusive days and converts timeouts', () => {
    expect(inclusiveDays('2030-01-01', '2030-01-05')).toBe(5);
    expect(timeoutToMinutes(2, 'HOURS')).toBe(120);
    expect(timeoutToMinutes(5, 'MINUTES')).toBe(5);
    expect(endOfDay('2030-01-01').toISOString()).toBe('2030-01-01T23:59:59.999Z');
  });
  it('counts working days, skipping weekends and holidays', () => {
    expect(workingDays('2026-12-21', '2026-12-25')).toBe(4); // Mon–Fri, Dec 25 is a holiday
    expect(workingDays('2026-12-26', '2026-12-27')).toBe(0); // weekend
    expect(isHoliday('2027-01-26')).toBe(true);
    expect(startOfWeek('2026-12-23').toISOString().slice(0, 10)).toBe('2026-12-21');
  });
  it('hashes passwords with crypto.scrypt and verifies them in constant time', async () => {
    const hash = await hashPassword('Test@1234');
    expect(hash).toMatch(/^scrypt\$\d+\$8\$1\$/);
    expect(hash).not.toContain('Test@1234');
    expect(await verifyPassword('Test@1234', hash)).toBe(true);
    expect(await verifyPassword('wrong', hash)).toBe(false);
    expect(await verifyPassword('x', 'bcrypt$old')).toBe(false);
    expect(await verifyPassword('x', null)).toBe(false);
    expect(await hashPassword('Test@1234')).not.toBe(hash); // random salt
  });
  it('normalises mongoose errors', () => {
    const ve = new (mongoose.model('User'))({}).validateSync();
    expect(normalise(ve).status).toBe(400);
    expect(normalise(new mongoose.Error.CastError('ObjectId', 'x', 'id')).status).toBe(400);
    expect(normalise(Object.create(mongoose.Error.VersionError.prototype)).status).toBe(409);
    expect(normalise({ type: 'entity.parse.failed' }).status).toBe(400);
    expect(normalise({ code: 11000, keyPattern: { email: 1 } }).status).toBe(409);
    expect(normalise(new Error('x'))).toBeNull();
    expect(AppError.codeFor(418)).toBe('INTERNAL_ERROR');
  });
});

describe('4.4 Notifications & 4.1 Dashboard', () => {
  it('lists notifications with unread count and marks them read', async () => {
    const { employee, manager } = await makeOrg();
    await makeWorkflows();
    const r = (await api().post('/api/v1/requests').set(employee.auth).send(leave(1, 1))).body;
    const n = await api().get('/api/v1/notifications').set(manager.auth);
    expect(n.body.unreadCount).toBe(1);
    expect(r.number).toBeGreaterThan(2000);
    expect(n.body.items[0].link).toBe(`/requests/${r.number}`);
    const read = await api().post(`/api/v1/notifications/${n.body.items[0].id}/read`).set(manager.auth);
    expect(read.body.read).toBe(true);
    expect((await api().get('/api/v1/notifications?unread=true').set(manager.auth)).body.totalItems).toBe(0);
    expect((await api().post(`/api/v1/notifications/${n.body.items[0].id}/read`).set(employee.auth)).status).toBe(404);

    // bell updates when a decision is made
    await api().post(`/api/v1/requests/${r.id}/actions`).set(manager.auth).send({ action: 'APPROVE' });
    const e = await api().get('/api/v1/notifications').set(employee.auth);
    expect(e.body.unreadCount).toBe(1);
    expect(e.body.items[0].title).toBe('Request approved');
    const all = await api().post('/api/v1/notifications/read-all').set(employee.auth);
    expect(all.body.updated).toBe(1);
  });

  it('returns role-aware dashboards', async () => {
    const { employee, manager, hr, admin } = await makeOrg();
    await makeWorkflows();
    await api().post('/api/v1/requests').set(employee.auth).send(leave(1, 1));
    const get = async (who) => (await api().get('/api/v1/dashboard/summary').set(who.auth)).body;

    const e = await get(employee);
    expect(e.kind).toBe('EMPLOYEE');
    expect(e.stats).toMatchObject({ openRequests: 1, sentBack: 0, leave: { used: 0, pending: 1, available: 19, total: 20 } });
    expect(e.stats.nextLeave.days).toBe(1);
    expect(e.recent).toHaveLength(1);
    expect(e.latest.steps).toHaveLength(1);

    const m = await get(manager);
    expect(m.kind).toBe('MANAGER');
    expect(m.waiting).toMatchObject({ count: 1, over24h: 0 });
    expect(m.waiting.series).toHaveLength(8);
    expect(m.queue).toHaveLength(1);
    expect(m.teamOut.days).toHaveLength(5);

    const h = await get(hr);
    expect(h.kind).toBe('ORG');
    expect(h.requests.count).toBe(1);
    expect(h.pending.count).toBe(1);
    expect(h.byType.LEAVE).toBe(1);
    expect(h.longestWaiting).toHaveLength(1);
    expect(h.admin).toBeUndefined();
    expect((await get(admin)).admin).toMatchObject({ workflows: 3, managerRequests: 0 });

    // after a decision the manager's average decision time and the analytics have data
    const id = e.recent[0].number;
    await api().post(`/api/v1/requests/${id}/actions`).set(manager.auth).send({ action: 'APPROVE' });
    expect((await get(manager)).avgDecision.decisions).toBe(1);
    const a = await api().get('/api/v1/analytics?weeks=4').set(hr.auth);
    expect(a.status).toBe(200);
    expect(a.body.avgApproval.series).toHaveLength(4);
    expect(a.body.rejectionRate.find((x) => x.type === 'LEAVE')).toMatchObject({ total: 1, pct: 0 });
    expect(a.body.slowest[0].name).toBe('Manager');
    expect((await api().get('/api/v1/analytics').set(employee.auth)).status).toBe(403);
  });
});
