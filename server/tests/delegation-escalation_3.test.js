const { api, useDb, makeOrg, makeUser, makeWorkflows, day, leave } = require('./helpers');
const Request = require('../src/models/Request_2');
const User = require('../src/models/User_1');
const AuditLog = require('../src/models/AuditLog_3');
const Notification = require('../src/models/Notification_4');
const escalation = require('../src/services/escalationService_3');

useDb();

async function setup() {
  const org = await makeOrg();
  await makeWorkflows();
  const deputy = await makeUser({ role: 'MANAGER', name: 'Deputy' });
  return { ...org, deputy };
}

const delegate = (from, to, start = 0, end = 3) =>
  api().post('/api/v1/delegations').set(from.auth).send({ delegateId: to.user.id, startDate: day(start), endDate: day(end), reason: 'Vacation' });

describe('3.3 Delegation', () => {
  it('delegate sees delegator items and acts on their behalf', async () => {
    const { employee, manager, deputy } = await setup();
    const r = (await api().post('/api/v1/requests').set(employee.auth).send(leave(1, 1))).body;
    const d = await delegate(manager, deputy);
    expect(d.status).toBe(201);
    expect(d.body.active).toBe(true);

    const inbox = await api().get('/api/v1/requests/inbox').set(deputy.auth);
    expect(inbox.body.totalItems).toBe(1);
    expect(inbox.body.items[0].viaDelegation).toBe(true);
    expect(inbox.body.delegatedFrom).toBe(1);

    const detail = await api().get(`/api/v1/requests/${r.id}`).set(deputy.auth);
    expect(detail.body.viewer.onBehalfOf).toBe(manager.user.id);

    const res = await api().post(`/api/v1/requests/${r.id}/actions`).set(deputy.auth).send({ action: 'APPROVE' });
    expect(res.status).toBe(200);
    const entry = await AuditLog.findOne({ action: 'APPROVE' });
    expect(String(entry.actor)).toBe(deputy.user.id);
    expect(String(entry.onBehalfOf)).toBe(manager.user.id);

    const given = await api().get('/api/v1/delegations?scope=given').set(manager.auth);
    expect(given.body.totalItems).toBe(1);
    const received = await api().get('/api/v1/delegations?scope=received').set(deputy.auth);
    expect(received.body.totalItems).toBe(1);
    expect((await api().get('/api/v1/delegations').set(deputy.auth)).body.totalItems).toBe(1);
    expect(await Notification.countDocuments({ user: deputy.user._id, type: 'DELEGATION' })).toBe(1);
  });

  it('a future delegation grants nothing yet', async () => {
    const { employee, manager, deputy } = await setup();
    const r = (await api().post('/api/v1/requests').set(employee.auth).send(leave(1, 1))).body;
    await delegate(manager, deputy, 5, 6);
    expect((await api().get('/api/v1/requests/inbox').set(deputy.auth)).body.totalItems).toBe(0);
    expect((await api().post(`/api/v1/requests/${r.id}/actions`).set(deputy.auth).send({ action: 'APPROVE' })).status).toBe(403);
  });

  it('rejects self, circular, overlapping and past delegations; removes with 204', async () => {
    const { manager, deputy, hr, employee } = await setup();
    const self = await delegate(manager, manager);
    expect(self.status).toBe(400);
    expect(self.body.fieldErrors.delegateId).toMatch(/yourself/);

    const ok = await delegate(manager, deputy);
    expect((await delegate(manager, hr)).status).toBe(409); // overlap
    const circ = await delegate(deputy, manager);
    expect(circ.status).toBe(409);
    expect(circ.body.message).toMatch(/Circular/);
    // chain: deputy -> hr, then hr -> manager closes the loop
    expect((await delegate(deputy, hr)).status).toBe(201);
    expect((await delegate(hr, manager)).status).toBe(409);

    expect((await delegate(hr, deputy, -5, -2)).status).toBe(400);
    expect((await api().post('/api/v1/delegations').set(hr.auth).send({ delegateId: '0123456789abcdef01234567', startDate: day(0), endDate: day(1) })).status).toBe(400);
    expect((await delegate(employee, deputy)).status).toBe(403);

    expect((await api().delete(`/api/v1/delegations/${ok.body.id}`).set(deputy.auth)).status).toBe(404);
    expect((await api().delete(`/api/v1/delegations/${ok.body.id}`).set(manager.auth)).status).toBe(204);
  });
});

describe('3.3 Auto-escalation', () => {
  it('escalates an overdue step to the approver manager, once per step', async () => {
    const { employee, manager, hr } = await setup();
    const r = (await api().post('/api/v1/requests').set(employee.auth).send(leave(1, 1))).body; // step timeout 1 minute
    expect(await escalation.escalateDue(new Date())).toBe(0);

    const later = new Date(Date.now() + 2 * 60 * 1000);
    expect(await escalation.escalateDue(later)).toBe(1);
    const doc = await Request.findById(r.id);
    expect(String(doc.currentApprover)).toBe(hr.user.id); // manager reports to HR
    expect(doc.status).toBe('PENDING');
    expect(doc.steps[0].escalated).toBe(true);

    expect(await escalation.escalateDue(new Date(Date.now() + 10 * 60 * 1000))).toBe(0); // only once
    const entry = await AuditLog.findOne({ action: 'ESCALATE' });
    expect(entry.actor).toBeNull();
    expect(entry.details.to.name).toBe('HR');
    expect(await Notification.countDocuments({ type: 'ESCALATION' })).toBe(2);

    const history = await api().get(`/api/v1/requests/${r.id}/history`).set(employee.auth);
    expect(history.body.items.map((h) => h.action)).toEqual(['CREATED', 'ESCALATE']);
    expect(history.body.items[1].isSystem).toBe(true);

    // the new approver can act; the old one cannot
    expect((await api().post(`/api/v1/requests/${r.id}/actions`).set(manager.auth).send({ action: 'APPROVE' })).status).toBe(403);
    expect((await api().post(`/api/v1/requests/${r.id}/actions`).set(hr.auth).send({ action: 'APPROVE' })).status).toBe(200);
  });

  it('falls back to HR when the approver has no manager', async () => {
    const { employee, manager, hr } = await setup();
    await User.updateOne({ _id: manager.user._id }, { manager: null });
    const r = (await api().post('/api/v1/requests').set(employee.auth).send(leave(1, 1))).body;
    await escalation.escalateDue(new Date(Date.now() + 2 * 60 * 1000));
    expect(String((await Request.findById(r.id)).currentApprover)).toBe(hr.user.id);
  });

  it('start/stop scheduler is idempotent', () => {
    const t1 = escalation.start(100000, { info() {}, error() {} });
    const t2 = escalation.start(100000);
    expect(t1).toBe(t2);
    escalation.stop();
    escalation.stop();
  });
});
