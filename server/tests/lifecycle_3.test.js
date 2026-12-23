const { api, useDb, makeOrg, makeUser, makeWorkflows, day, leave } = require('./helpers');
const Request = require('../src/models/Request_2');
const User = require('../src/models/User_1');
const lifecycle = require('../src/services/lifecycleService_3');

useDb();

async function setup() {
  const org = await makeOrg();
  await makeWorkflows();
  return org;
}

const act = (who, id, body) => api().post(`/api/v1/requests/${id}/actions`).set(who.auth).send(body);
const balance = async (u) => (await User.findById(u.user._id)).leaveBalance;

describe('3.1 Approval actions & lifecycle', () => {
  it('moves a 5-day leave through Manager → HR to Approved and deducts the balance', async () => {
    const { employee, manager, hr } = await setup();
    const r = (await api().post('/api/v1/requests').set(employee.auth).send(leave(2, 6))).body;
    expect(r.totalSteps).toBe(2);

    const detailForManager = await api().get(`/api/v1/requests/${r.id}`).set(manager.auth);
    expect(detailForManager.body.allowedActions).toEqual(['APPROVE', 'REJECT', 'SEND_BACK']);
    const detailForOwner = await api().get(`/api/v1/requests/${r.id}`).set(employee.auth);
    expect(detailForOwner.body.allowedActions).toEqual(['WITHDRAW']);
    const detailForHr = await api().get(`/api/v1/requests/${r.id}`).set(hr.auth);
    expect(detailForHr.body.allowedActions).toEqual([]);

    const s1 = await act(manager, r.id, { action: 'APPROVE', comment: 'ok' });
    expect(s1.status).toBe(200);
    expect(s1.body).toMatchObject({ status: 'PENDING' });
    expect(s1.body.currentStep.approver.id).toBe(hr.user.id);

    // manager can no longer act: not their step
    expect((await act(manager, r.id, { action: 'APPROVE' })).status).toBe(403);

    const s2 = await act(hr, r.id, { action: 'APPROVE' });
    expect(s2.body.status).toBe('APPROVED');
    expect(await balance(employee)).toBe(15);

    // approved: approver actions are no longer legal
    expect((await act(hr, r.id, { action: 'APPROVE' })).status).toBe(409);

    const history = await api().get(`/api/v1/requests/${r.id}/history`).set(employee.auth);
    expect(history.body.items.map((h) => h.action)).toEqual(['CREATED', 'APPROVE', 'APPROVE']);

    // cancel before start restores balance
    const c = await api().post(`/api/v1/requests/${r.id}/cancel`).set(employee.auth).send({});
    expect(c.body.status).toBe('CANCELLED');
    expect(await balance(employee)).toBe(20);
    expect((await api().post(`/api/v1/requests/${r.id}/cancel`).set(employee.auth).send({})).status).toBe(409);
  });

  it('reject requires a comment and is final', async () => {
    const { employee, manager } = await setup();
    const r = (await api().post('/api/v1/requests').set(employee.auth).send(leave(1, 1))).body;
    const noComment = await act(manager, r.id, { action: 'REJECT' });
    expect(noComment.status).toBe(400);
    expect(noComment.body.fieldErrors.comment).toBeDefined();
    const rej = await act(manager, r.id, { action: 'REJECT', comment: 'Busy week' });
    expect(rej.body).toMatchObject({ status: 'REJECTED', lastComment: 'Busy week' });
    expect((await act(manager, r.id, { action: 'APPROVE' })).status).toBe(409);
    expect((await api().post(`/api/v1/requests/${r.id}/withdraw`).set(employee.auth).send({})).status).toBe(409);
  });

  it('send back → edit and resubmit restarts from the first step', async () => {
    const { employee, manager, hr } = await setup();
    const r = (await api().post('/api/v1/requests').set(employee.auth).send(leave(2, 6))).body;
    await act(manager, r.id, { action: 'APPROVE' });
    const sb = await act(hr, r.id, { action: 'SEND_BACK', comment: 'Please shorten' });
    expect(sb.body.status).toBe('SENT_BACK');

    const ownerView = await api().get(`/api/v1/requests/${r.id}`).set(employee.auth);
    expect(ownerView.body.allowedActions).toEqual(['RESUBMIT', 'WITHDRAW']);

    const stranger = await makeUser();
    expect((await api().put(`/api/v1/requests/${r.id}`).set(stranger.auth).send(leave(2, 3))).status).toBe(403);
    expect((await api().put(`/api/v1/requests/${r.id}`).set(employee.auth).send({ type: 'WFH', startDate: day(2), endDate: day(3), reason: 'Wrong type now' })).status).toBe(400);

    const re = await api().put(`/api/v1/requests/${r.id}`).set(employee.auth).send({ ...leave(2, 3), version: ownerView.body.version });
    expect(re.status).toBe(200);
    expect(re.body).toMatchObject({ status: 'PENDING', days: 2, totalSteps: 1 });
    expect(re.body.currentStep).toMatchObject({ index: 0 });
    expect(re.body.currentStep.approver.id).toBe(manager.user.id);
    expect(re.body.steps.every((s) => s.status !== 'APPROVED')).toBe(true);
    expect((await api().put(`/api/v1/requests/${r.id}`).set(employee.auth).send(leave(2, 3))).status).toBe(409);
  });

  it('rejects stale versions with 409 (concurrency)', async () => {
    const { employee, manager } = await setup();
    const r = (await api().post('/api/v1/requests').set(employee.auth).send(leave(1, 1))).body;
    const res = await act(manager, r.id, { action: 'APPROVE', version: r.version + 5 });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/changed by someone else/);
  });

  it('cannot cancel a WFH or a leave that already started', async () => {
    const { employee, manager } = await setup();
    const w = (await api().post('/api/v1/requests').set(employee.auth).send({ type: 'WFH', startDate: day(1), endDate: day(1), reason: 'Deliveries' })).body;
    await act(manager, w.id, { action: 'APPROVE' });
    expect((await api().post(`/api/v1/requests/${w.id}/cancel`).set(employee.auth).send({})).status).toBe(409);
    const l = (await api().post('/api/v1/requests').set(employee.auth).send(leave(2, 2))).body;
    await act(manager, l.id, { action: 'APPROVE' });
    // the leave has started: move its dates into the past
    await Request.updateOne({ _id: l.id }, { startDate: new Date(Date.now() - 86400000), endDate: new Date() });
    expect((await api().post(`/api/v1/requests/${l.id}/cancel`).set(employee.auth).send({})).status).toBe(409);
  });

  it('refuses final approval when the balance was reduced meanwhile', async () => {
    const { employee, manager } = await setup();
    const r = (await api().post('/api/v1/requests').set(employee.auth).send(leave(1, 2))).body;
    await User.updateOne({ _id: employee.user._id }, { leaveBalance: 1 });
    const res = await act(manager, r.id, { action: 'APPROVE' });
    expect(res.status).toBe(409);
    expect((await Request.findById(r.id)).status).toBe('PENDING');
  });

  it('assertAllowed covers unknown actions and owner checks', () => {
    expect(() => lifecycle.assertAllowed('NOPE', { status: 'PENDING' }, {})).toThrow(/Unknown action/);
    expect(() => lifecycle.assertAllowed('WITHDRAW', { status: 'PENDING' }, { isOwner: false })).toThrow(/Only the owner/);
  });

  it('refuses to route a step whose role nobody holds (409)', async () => {
    const { employee, admin } = await setup();
    const wf = (await api().get('/api/v1/workflows?requestType=WFH').set(admin.auth)).body.items[0];
    await api().put(`/api/v1/workflows/${wf.id}`).set(admin.auth).send({
      name: wf.name,
      steps: [
        { approverType: 'ROLE', role: 'ADMIN', timeout: { value: 1, unit: 'HOURS' } },
        { approverType: 'ROLE', role: 'MANAGER', timeout: { value: 1, unit: 'HOURS' } },
      ],
    });
    await User.deleteMany({ role: 'MANAGER' });
    const res = await api().post('/api/v1/requests').set(employee.auth).send({ type: 'WFH', startDate: day(1), endDate: day(1), reason: 'Testing routing' });
    expect(res.status).toBe(201);
    const approve = await act(admin, res.body.id, { action: 'APPROVE' });
    expect(approve.status).toBe(409);
    expect(approve.body.message).toMatch(/No user currently holds the MANAGER role/);
  });
});
