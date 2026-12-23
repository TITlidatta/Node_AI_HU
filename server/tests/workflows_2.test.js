const { api, useDb, makeOrg, makeWorkflows, leave, mins } = require('./helpers');
const { evaluate, matchesCondition } = require('../src/services/workflowService_2');

useDb();

const body = (overrides = {}) => ({
  requestType: 'LEAVE',
  name: 'Leave approval',
  steps: [{ approverType: 'REPORTING_MANAGER', timeout: mins(30) }],
  ...overrides,
});

describe('2.1 workflow evaluation (unit)', () => {
  const wf = { steps: [{ id: 1, condition: null }, { id: 2, condition: { field: 'days', operator: 'gt', value: 3 } }, { id: 3, condition: { field: 'amount', operator: 'lte', value: 10 } }] };
  it('selects steps whose condition matches', () => {
    expect(evaluate(wf, { days: 5 }).map((s) => s.id)).toEqual([1, 2]);
    expect(evaluate(wf, { days: 2 }).map((s) => s.id)).toEqual([1]);
    expect(evaluate(wf, { amount: 5 }).map((s) => s.id)).toEqual([1, 3]);
  });
  it('supports every operator and rejects unknown ones', () => {
    const c = (operator, value) => ({ field: 'days', operator, value });
    expect(matchesCondition(c('gte', 3), { days: 3 })).toBe(true);
    expect(matchesCondition(c('lt', 3), { days: 2 })).toBe(true);
    expect(matchesCondition(c('eq', 3), { days: 3 })).toBe(true);
    expect(matchesCondition(c('nope', 3), { days: 3 })).toBe(false);
    expect(matchesCondition(c('gt', 3), {})).toBe(false);
  });
});

describe('2.1 workflow API', () => {
  it('creates, lists, reads and updates a workflow (Admin only)', async () => {
    const { admin, hr } = await makeOrg();
    const created = await api().post('/api/v1/workflows').set(admin.auth).send(body());
    expect(created.status).toBe(201);
    expect(created.body.steps).toHaveLength(1);

    expect((await api().post('/api/v1/workflows').set(admin.auth).send(body())).status).toBe(409);
    expect((await api().get('/api/v1/workflows').set(hr.auth)).status).toBe(403);

    const list = await api().get('/api/v1/workflows?requestType=LEAVE&search=leave').set(admin.auth);
    expect(list.body.totalItems).toBe(1);
    const one = await api().get(`/api/v1/workflows/${created.body.id}`).set(admin.auth);
    expect(one.body.name).toBe('Leave approval');

    const updated = await api().put(`/api/v1/workflows/${created.body.id}`).set(admin.auth).send({
      name: 'Leave v2',
      version: created.body.version,
      steps: [...body().steps, { approverType: 'ROLE', role: 'HR', timeout: { value: 2, unit: 'HOURS' }, condition: { field: 'days', operator: 'gt', value: 2 } }],
    });
    expect(updated.status).toBe(200);
    expect(updated.body.steps).toHaveLength(2);

    const stale = await api().put(`/api/v1/workflows/${created.body.id}`).set(admin.auth).send({ name: 'Stale', version: created.body.version, steps: body().steps });
    expect(stale.status).toBe(409);
    expect((await api().get('/api/v1/workflows/0123456789abcdef01234567').set(admin.auth)).status).toBe(404);
    expect((await api().put('/api/v1/workflows/0123456789abcdef01234567').set(admin.auth).send({ name: 'Nope', steps: body().steps })).status).toBe(404);
  });

  it('validates configuration', async () => {
    const { admin } = await makeOrg();
    const empty = await api().post('/api/v1/workflows').set(admin.auth).send(body({ steps: [] }));
    expect(empty.status).toBe(400);
    expect(empty.body.fieldErrors.steps).toMatch(/at least one step/);

    const allConditional = await api().post('/api/v1/workflows').set(admin.auth).send(body({ steps: [{ approverType: 'REPORTING_MANAGER', timeout: mins(5), condition: { field: 'days', operator: 'gt', value: 1 } }] }));
    expect(allConditional.status).toBe(400);

    const wrongField = await api().post('/api/v1/workflows').set(admin.auth).send(body({ steps: [{ approverType: 'REPORTING_MANAGER', timeout: mins(5) }, { approverType: 'ROLE', role: 'HR', timeout: mins(5), condition: { field: 'amount', operator: 'gt', value: 1 } }] }));
    expect(wrongField.status).toBe(400);
    expect(wrongField.body.fieldErrors['steps.1.condition.field']).toBeDefined();

    const noRole = await api().post('/api/v1/workflows').set(admin.auth).send(body({ steps: [{ approverType: 'ROLE', timeout: mins(5) }] }));
    expect(noRole.status).toBe(400);
  });

  it('a changed condition changes the chain of newly raised requests (no code change)', async () => {
    const { admin, employee } = await makeOrg();
    const [leaveWf] = await makeWorkflows();
    const before = await api().post('/api/v1/requests').set(employee.auth).send(leave(1, 3));
    expect(before.body.totalSteps).toBe(1); // 3 days, HR only when > 3

    const wf = (await api().get(`/api/v1/workflows/${leaveWf.id}`).set(admin.auth)).body;
    const steps = wf.steps.map(({ id, ...s }) => s);
    steps[1].condition.value = 1;
    await api().put(`/api/v1/workflows/${wf.id}`).set(admin.auth).send({ name: wf.name, steps });

    const after = await api().post('/api/v1/requests').set(employee.auth).send(leave(10, 11));
    expect(after.body.totalSteps).toBe(2);
  });
});
