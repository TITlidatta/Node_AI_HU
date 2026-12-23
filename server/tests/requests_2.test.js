const { api, useDb, makeOrg, makeUser, makeWorkflows, day, leave } = require('./helpers');
const AuditLog = require('../src/models/AuditLog_3');
const Notification = require('../src/models/Notification_4');

useDb();

async function setup() {
  const org = await makeOrg();
  await makeWorkflows();
  return org;
}

describe('2.2 Raising & tracking requests', () => {
  it('raises each request type as Pending at the first step', async () => {
    const { employee, manager } = await setup();
    const l = await api().post('/api/v1/requests').set(employee.auth).send(leave(1, 2));
    expect(l.status).toBe(201);
    expect(l.body).toMatchObject({ type: 'LEAVE', status: 'PENDING', days: 2, totalSteps: 1 });
    expect(l.body.currentStep.approver.id).toBe(manager.user.id);

    const w = await api().post('/api/v1/requests').set(employee.auth).send({ type: 'WFH', startDate: day(5), endDate: day(5), reason: 'Plumber visit' });
    expect(w.status).toBe(201);
    const e = await api().post('/api/v1/requests').set(employee.auth).send({ type: 'EXPENSE', amount: 6000, category: 'TRAVEL', expenseDate: day(-2), reason: 'Client visit flights' });
    expect(e.status).toBe(201);
    expect(e.body.totalSteps).toBe(2);

    expect(await AuditLog.countDocuments({ action: 'CREATED' })).toBe(3);
    expect(await Notification.countDocuments({ user: manager.user._id, type: 'ASSIGNMENT' })).toBe(3);
  });

  it('validates fields by type on the server', async () => {
    const { employee } = await setup();
    const res = await api().post('/api/v1/requests').set(employee.auth).send({ type: 'EXPENSE', reason: 'x', startDate: day(1) });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.fieldErrors)).toEqual(expect.arrayContaining(['reason', 'startDate', 'amount', 'category', 'expenseDate']));
    const order = await api().post('/api/v1/requests').set(employee.auth).send(leave(3, 1));
    expect(order.body.fieldErrors.endDate).toMatch(/on or after/);
    const past = await api().post('/api/v1/requests').set(employee.auth).send(leave(-2, 1));
    expect(past.status).toBe(400);
    const future = await api().post('/api/v1/requests').set(employee.auth).send({ type: 'EXPENSE', amount: 5, category: 'MEALS', expenseDate: day(3), reason: 'Lunch with client' });
    expect(future.status).toBe(400);
  });

  it('rejects overlapping Leave/WFH and leave beyond the balance', async () => {
    const { employee } = await setup();
    await api().post('/api/v1/requests').set(employee.auth).send(leave(1, 3));
    const overlap = await api().post('/api/v1/requests').set(employee.auth).send({ type: 'WFH', startDate: day(3), endDate: day(4), reason: 'Overlap test' });
    expect(overlap.status).toBe(409);
    expect(overlap.body.message).toMatch(/overlap/);

    const tooMany = await api().post('/api/v1/requests').set(employee.auth).send(leave(10, 27)); // 18 days, 17 left after 3 reserved
    expect(tooMany.status).toBe(409);
    expect(tooMany.body.message).toMatch(/Insufficient leave balance/);
  });

  it('requester without a manager cannot raise; managers raise their own; Admin → 403', async () => {
    const { manager, admin } = await setup();
    const lone = await makeUser({ leaveBalance: 5 });
    const res = await api().post('/api/v1/requests').set(lone.auth).send(leave(1, 1));
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('NO_MANAGER');
    const own = await api().post('/api/v1/requests').set(manager.auth).send({ type: 'WFH', startDate: day(1), endDate: day(1), reason: 'Working from home' });
    expect(own.status).toBe(201);
    expect(own.body.currentStep.approver.name).toBe('HR'); // the manager's own manager
    expect((await api().post('/api/v1/requests').set(admin.auth).send(leave(1, 1))).status).toBe(403);
  });

  it('returns 409 when no workflow is configured for the type', async () => {
    const { employee } = await makeOrg();
    const res = await api().post('/api/v1/requests').set(employee.auth).send(leave(1, 1));
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/No approval workflow/);
  });

  it('lists own requests with pagination, sort and status filter; withdraws pending', async () => {
    const { employee, manager } = await setup();
    const a = await api().post('/api/v1/requests').set(employee.auth).send(leave(1, 1));
    await api().post('/api/v1/requests').set(employee.auth).send(leave(5, 5));
    const list = await api().get('/api/v1/requests?size=1&sort=startDate,asc').set(employee.auth);
    expect(list.body).toMatchObject({ totalItems: 2, totalPages: 2 });
    expect(list.body.items[0].id).toBe(a.body.id);

    const w = await api().post(`/api/v1/requests/${a.body.id}/withdraw`).set(employee.auth).send({});
    expect(w.status).toBe(200);
    expect(w.body.status).toBe('WITHDRAWN');
    const pending = await api().get('/api/v1/requests?status=PENDING&type=LEAVE&search=family').set(employee.auth);
    expect(pending.body.totalItems).toBe(1);
    expect((await api().post(`/api/v1/requests/${a.body.id}/withdraw`).set(employee.auth).send({})).status).toBe(409);
    expect(await Notification.countDocuments({ user: manager.user._id, title: 'Request withdrawn' })).toBe(1);
    expect((await api().post('/api/v1/requests/0123456789abcdef01234567/withdraw').set(employee.auth).send({})).status).toBe(404);
    expect((await api().post('/api/v1/requests/0123456789abcdef01234567/actions').set(manager.auth).send({ action: 'APPROVE' })).status).toBe(404);
    expect((await api().put('/api/v1/requests/0123456789abcdef01234567').set(employee.auth).send(leave(1, 1))).status).toBe(404);
  });

  it('protects request detail from unrelated users', async () => {
    const { employee, hr, admin } = await setup();
    const stranger = await makeUser();
    const r = await api().post('/api/v1/requests').set(employee.auth).send(leave(1, 1));
    expect((await api().get(`/api/v1/requests/${r.body.id}`).set(stranger.auth)).status).toBe(403);
    expect((await api().get(`/api/v1/requests/${r.body.id}/history`).set(stranger.auth)).status).toBe(403);
    expect((await api().get(`/api/v1/requests/${r.body.id}`).set(hr.auth)).status).toBe(200);
    expect((await api().get(`/api/v1/requests/${r.body.id}`).set(admin.auth)).status).toBe(200);
    expect((await api().get('/api/v1/requests/0123456789abcdef01234567').set(admin.auth)).status).toBe(404);
  });
});

describe('4.2 All requests & audit (HR/Admin)', () => {
  it('filters all requests by type, status, employee, search and date range', async () => {
    const { employee, hr, admin, manager } = await setup();
    await api().post('/api/v1/requests').set(employee.auth).send(leave(1, 1));
    await api().post('/api/v1/requests').set(employee.auth).send({ type: 'WFH', startDate: day(4), endDate: day(4), reason: 'Home internet test' });
    const all = await api().get('/api/v1/requests/all').set(hr.auth);
    expect(all.body.totalItems).toBe(2);
    expect((await api().get('/api/v1/requests/all?type=WFH&status=PENDING').set(hr.auth)).body.totalItems).toBe(1);
    expect((await api().get(`/api/v1/requests/all?employeeId=${employee.user.id}`).set(admin.auth)).body.totalItems).toBe(2);
    expect((await api().get('/api/v1/requests/all?search=Employee').set(admin.auth)).body.totalItems).toBe(2);
    expect((await api().get(`/api/v1/requests/all?from=${day(-1)}&to=${day(0)}`).set(admin.auth)).body.totalItems).toBe(2);
    expect((await api().get('/api/v1/requests/all').set(manager.auth)).status).toBe(403);
    expect((await api().get('/api/v1/requests/inbox?type=LEAVE&search=Employee').set(manager.auth)).body.totalItems).toBe(1);

    const audit = await api().get('/api/v1/audit?action=CREATED&entityType=REQUEST').set(hr.auth);
    expect(audit.body.totalItems).toBe(2);
    expect(audit.body.items[0].actor.name).toBe('Employee');
    expect((await api().get(`/api/v1/audit?actorId=${employee.user.id}&search=Employee&from=${day(-1)}&to=${day(0)}`).set(hr.auth)).body.totalItems).toBe(2);
    expect((await api().get('/api/v1/audit').set(employee.auth)).status).toBe(403);
  });
});

describe('Design support: numbers, preview, inbox tabs, requester context', () => {
  it('addresses requests by short number and searches by #number', async () => {
    const { employee, admin } = await setup();
    const r = (await api().post('/api/v1/requests').set(employee.auth).send(leave(1, 1))).body;
    expect((await api().get(`/api/v1/requests/${r.number}`).set(employee.auth)).body.id).toBe(r.id);
    expect((await api().get(`/api/v1/requests/${r.number}/history`).set(employee.auth)).status).toBe(200);
    expect((await api().get('/api/v1/requests/999999').set(employee.auth)).status).toBe(404);
    expect((await api().get('/api/v1/requests/not-an-id').set(employee.auth)).status).toBe(400);
    expect((await api().get(`/api/v1/requests/all?search=%23${r.number}`).set(admin.auth)).body.totalItems).toBe(1);
    expect((await api().get(`/api/v1/requests?search=${r.number}`).set(employee.auth)).body.totalItems).toBe(1);
    const audit = await api().get(`/api/v1/audit?requestNumber=${r.number}`).set(admin.auth);
    expect(audit.body.items[0].request).toMatchObject({ number: r.number, type: 'LEAVE' });
  });

  it('previews the approval path, resolving people and conditional steps', async () => {
    const { employee, admin } = await setup();
    const short = await api().get('/api/v1/workflows/preview?type=LEAVE&days=2').set(employee.auth);
    expect(short.body).toMatchObject({ configured: true, hasManager: true, manager: { name: 'Manager' } });
    expect(short.body.steps).toHaveLength(1);
    expect(short.body.steps[0].approver.name).toBe('Manager');
    expect(short.body.skipped).toHaveLength(1);
    const long = await api().get('/api/v1/workflows/preview?type=LEAVE&days=5').set(employee.auth);
    expect(long.body.steps.map((s) => s.approver.name)).toEqual(['Manager', 'HR']);
    expect(long.body.steps[1].condition).toMatchObject({ field: 'days', operator: 'gt', value: 3 });
    expect((await api().get('/api/v1/workflows/preview?type=LEAVE').set(admin.auth)).status).toBe(403);
    const lone = await makeUser();
    const blocked = await api().get('/api/v1/workflows/preview?type=WFH').set(lone.auth);
    expect(blocked.body).toMatchObject({ hasManager: false });
    const list = await api().get('/api/v1/workflows').set(admin.auth);
    expect(list.body.items[0]).toHaveProperty('inProgress', 0);
  });

  it('splits the inbox into mine / delegated / decided and gives approvers requester context', async () => {
    const { employee, manager } = await setup();
    const r = (await api().post('/api/v1/requests').set(employee.auth).send(leave(1, 2))).body;
    const mine = await api().get('/api/v1/requests/inbox?scope=mine').set(manager.auth);
    expect(mine.body).toMatchObject({ totalItems: 1, counts: { mine: 1, delegated: 0 } });
    expect((await api().get('/api/v1/requests/inbox?scope=delegated').set(manager.auth)).body.totalItems).toBe(0);
    const detail = await api().get(`/api/v1/requests/${r.number}`).set(manager.auth);
    expect(detail.body.requesterContext).toMatchObject({ leaveAvailable: 18, approvedThisYear: 0, rejectedThisYear: 0, teamOverlap: [] });
    expect((await api().get(`/api/v1/requests/${r.number}`).set(employee.auth)).body.ownerBalance).toMatchObject({ leaveBalance: 20, leaveAvailable: 18 });
    await api().post(`/api/v1/requests/${r.number}/actions`).set(manager.auth).send({ action: 'APPROVE' });
    expect((await api().get('/api/v1/requests/inbox?scope=decided').set(manager.auth)).body.totalItems).toBe(1);
  });

  it('rejects ranges with no working days', async () => {
    const { employee } = await setup();
    let sat = new Date();
    while (sat.getUTCDay() !== 6) sat = new Date(sat.getTime() + 86400000);
    sat = new Date(sat.getTime() + 7 * 86400000);
    const sun = new Date(sat.getTime() + 86400000);
    const iso = (d) => d.toISOString().slice(0, 10);
    const res = await api().post('/api/v1/requests').set(employee.auth).send({ type: 'WFH', startDate: iso(sat), endDate: iso(sun), reason: 'Weekend only' });
    expect(res.status).toBe(400);
  });
});
