const { api, useDb, makeUser, makeOrg } = require('./helpers');
const AuditLog = require('../src/models/AuditLog_3');
const Notification = require('../src/models/Notification_4');

useDb();

describe('2.3 Users, roles and reporting lines', () => {
  it('lists users paginated: full view for Admin, summary for others', async () => {
    const org = await makeOrg();
    const res = await api().get('/api/v1/users?page=1&size=2&sort=name,asc').set(org.admin.auth);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ page: 1, size: 2, totalItems: 4, totalPages: 2 });
    expect(res.body.items[0]).toHaveProperty('leaveBalance');

    const emp = await api().get('/api/v1/users?role=MANAGER').set(org.employee.auth);
    expect(emp.body.items).toHaveLength(1);
    expect(emp.body.items[0]).not.toHaveProperty('leaveBalance');

    const search = await api().get('/api/v1/users?search=hr').set(org.admin.auth);
    expect(search.body.items.map((u) => u.name)).toContain('HR');
    const noMgr = await api().get('/api/v1/users?hasManager=false').set(org.admin.auth);
    expect(noMgr.body.totalItems).toBe(2);
    expect((await api().get('/api/v1/users?sort=password,asc').set(org.admin.auth)).status).toBe(400);
  });

  it('Admin can change role, manager and balance; changes are audited', async () => {
    const org = await makeOrg();
    const res = await api().put(`/api/v1/users/${org.employee.user.id}`).set(org.admin.auth).send({ role: 'MANAGER', managerId: org.hr.user.id, leaveBalance: 12 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ role: 'MANAGER', leaveBalance: 12 });
    expect(res.body.manager.id).toBe(org.hr.user.id);
    expect(await AuditLog.countDocuments({ action: 'USER_UPDATED' })).toBe(1);
  });

  it('non-Admins cannot change roles (403)', async () => {
    const org = await makeOrg();
    const res = await api().put(`/api/v1/users/${org.employee.user.id}`).set(org.hr.auth).send({ role: 'ADMIN' });
    expect(res.status).toBe(403);
  });

  it('rejects self-reporting, loops, self role change and empty bodies', async () => {
    const org = await makeOrg();
    const self = await api().put(`/api/v1/users/${org.manager.user.id}`).set(org.admin.auth).send({ managerId: org.manager.user.id });
    expect(self.status).toBe(400);
    // hr -> manager would create loop (manager already reports to hr)
    const notManager = await api().put(`/api/v1/users/${org.hr.user.id}`).set(org.admin.auth).send({ managerId: org.employee.user.id });
    expect(notManager.body.fieldErrors.managerId).toMatch(/Manager or HR/);
    const loop = await api().put(`/api/v1/users/${org.hr.user.id}`).set(org.admin.auth).send({ managerId: org.manager.user.id });
    expect(loop.status).toBe(400);
    expect(loop.body.fieldErrors.managerId).toMatch(/reports/);
    const own = await api().put(`/api/v1/users/${org.admin.user.id}`).set(org.admin.auth).send({ role: 'HR' });
    expect(own.status).toBe(400);
    expect((await api().put(`/api/v1/users/${org.hr.user.id}`).set(org.admin.auth).send({})).status).toBe(400);
    const missing = await api().put('/api/v1/users/0123456789abcdef01234567').set(org.admin.auth).send({ leaveBalance: 3 });
    expect(missing.status).toBe(404);
    const ghost = await api().put(`/api/v1/users/${org.hr.user.id}`).set(org.admin.auth).send({ managerId: '0123456789abcdef01234567' });
    expect(ghost.status).toBe(400);
  });

  it('returns the caller own leave balance', async () => {
    const org = await makeOrg();
    const res = await api().get('/api/v1/leave-balance').set(org.employee.auth);
    expect(res.body.leaveBalance).toBe(20);
  });
});

describe('2.3 Manager-change requests', () => {
  async function setup() {
    const org = await makeOrg();
    const manager2 = await makeUser({ role: 'MANAGER', name: 'Manager Two' });
    const lone = await makeUser({ role: 'EMPLOYEE', name: 'Lonely' });
    return { ...org, manager2, lone };
  }

  it('employee requests a manager; only one pending at a time; admin approves', async () => {
    const o = await setup();
    const created = await api().post('/api/v1/manager-change-requests').set(o.lone.auth).send({ requestedManagerId: o.manager2.user.id, reason: 'Joining team two' });
    expect(created.status).toBe(201);
    expect(created.body.status).toBe('PENDING');

    const second = await api().post('/api/v1/manager-change-requests').set(o.lone.auth).send({ requestedManagerId: o.manager.user.id, reason: 'Changed my mind' });
    expect(second.status).toBe(409);

    const mine = await api().get('/api/v1/manager-change-requests').set(o.lone.auth);
    expect(mine.body.totalItems).toBe(1);
    const all = await api().get('/api/v1/manager-change-requests?status=PENDING').set(o.admin.auth);
    expect(all.body.totalItems).toBe(1);

    const decided = await api().post(`/api/v1/manager-change-requests/${created.body.id}/decision`).set(o.admin.auth).send({ decision: 'APPROVE' });
    expect(decided.status).toBe(200);
    expect(decided.body.status).toBe('APPROVED');
    const me = await api().get('/api/v1/auth/me').set(o.lone.auth);
    expect(me.body.manager.id).toBe(o.manager2.user.id);
    expect(await AuditLog.countDocuments({ action: 'MANAGER_CHANGE_APPROVED' })).toBe(1);
    expect(await Notification.countDocuments({ user: o.lone.user._id, type: 'MANAGER_CHANGE' })).toBe(1);
    expect(await Notification.countDocuments({ user: o.manager2.user._id, type: 'MANAGER_CHANGE' })).toBe(1);

    const again = await api().post(`/api/v1/manager-change-requests/${created.body.id}/decision`).set(o.admin.auth).send({ decision: 'REJECT', comment: 'nope' });
    expect(again.status).toBe(409);
  });

  it('reject requires a comment; target must be a Manager; non-admin cannot decide', async () => {
    const o = await setup();
    const notMgr = await api().post('/api/v1/manager-change-requests').set(o.lone.auth).send({ requestedManagerId: o.employee.user.id, reason: 'A colleague is great' });
    expect(notMgr.status).toBe(400);
    const same = await api().post('/api/v1/manager-change-requests').set(o.employee.auth).send({ requestedManagerId: o.manager.user.id, reason: 'Same one again' });
    expect(same.status).toBe(400);

    const created = await api().post('/api/v1/manager-change-requests').set(o.lone.auth).send({ requestedManagerId: o.manager2.user.id, reason: 'Joining team two' });
    expect((await api().post(`/api/v1/manager-change-requests/${created.body.id}/decision`).set(o.hr.auth).send({ decision: 'APPROVE' })).status).toBe(403);
    const noComment = await api().post(`/api/v1/manager-change-requests/${created.body.id}/decision`).set(o.admin.auth).send({ decision: 'REJECT' });
    expect(noComment.status).toBe(400);
    expect(noComment.body.fieldErrors.comment).toBeDefined();
    const rejected = await api().post(`/api/v1/manager-change-requests/${created.body.id}/decision`).set(o.admin.auth).send({ decision: 'REJECT', comment: 'Team is full' });
    expect(rejected.body).toMatchObject({ status: 'REJECTED', decisionComment: 'Team is full' });
    expect((await api().post('/api/v1/manager-change-requests/0123456789abcdef01234567/decision').set(o.admin.auth).send({ decision: 'APPROVE' })).status).toBe(404);
  });

  it('rejects a manager request that would create a loop', async () => {
    const o = await setup();
    // make manager2 report to lone, then lone asks for manager2
    await api().put(`/api/v1/users/${o.lone.user.id}`).set(o.admin.auth).send({ role: 'MANAGER' });
    await api().put(`/api/v1/users/${o.manager2.user.id}`).set(o.admin.auth).send({ managerId: o.lone.user.id });
    const res = await api().post('/api/v1/manager-change-requests').set(o.lone.auth).send({ requestedManagerId: o.manager2.user.id, reason: 'Loop attempt' });
    expect(res.status).toBe(400);
  });
});
