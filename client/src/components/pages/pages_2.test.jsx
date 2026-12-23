import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderApp, shellApis } from '../../test/app';
import { mockApi, page, sampleRequest, users } from '../../test/utils';
import { validateDraft, hasErrors, toBody, toDraft, runsFor } from '../organisms/WorkflowBuilder_2';
import { VALIDATORS, toPayload, fromRequest } from '../organisms/RequestForm_2';
import { buildTree, descendantsOf } from '../organisms/ReportingTreePicker_2';

const preview = { type: 'LEAVE', hasManager: true, manager: { id: 'u-mgr', name: 'Morgan Manager' }, configured: true, name: 'Leave approval', steps: [{ id: 's1', name: '', approverType: 'REPORTING_MANAGER', role: null, condition: null, timeoutMinutes: 2880, approver: { id: 'u-mgr', name: 'Morgan Manager', role: 'MANAGER' } }], skipped: [{ id: 's2', name: 'HR check', approverType: 'ROLE', role: 'HR', condition: { field: 'days', operator: 'gt', value: 3 }, timeoutMinutes: 1440, approver: null }] };
const empDash = { kind: 'EMPLOYEE', hasManager: true, stats: { openRequests: 1, sentBack: 0, leave: { used: 2, pending: 3, available: 15, total: 20, balance: 18 }, approvedThisYear: 1, rejectedThisYear: 0, nextLeave: null }, recent: [], latest: null, managerRequest: null };

describe('My Requests (M2)', () => {
  it('lists requests, filters by status tab and opens a row', async () => {
    const api = mockApi({ ...shellApis, 'GET /requests': page([sampleRequest({ number: 2041 }), sampleRequest({ id: 'r2', number: 2042, type: 'EXPENSE', amount: 5400, expenseDate: '2029-12-01', status: 'APPROVED' })]), 'GET /requests/:id': sampleRequest({ number: 2041 }), 'GET /requests/:id/history': { items: [] } });
    renderApp('/requests', { role: 'EMPLOYEE' });
    expect(await screen.findByText('Expense · ₹5,400')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Approved' }));
    await waitFor(() => expect(api.mock.calls.some(([r]) => r.url.includes('status=APPROVED'))).toBe(true));
    fireEvent.click(screen.getAllByText('Leave · Jan 10–12')[0]);
    expect(await screen.findByRole('heading', { name: /Leave · Jan 10–12/ })).toBeInTheDocument();
  });

  it('empty state invites the first request', async () => {
    mockApi({ ...shellApis, 'GET /requests': page([]) });
    renderApp('/requests', { role: 'EMPLOYEE' });
    expect(await screen.findByText('No requests yet')).toBeInTheDocument();
  });
});

describe('New request form (M2)', () => {
  it('raises a leave request with the live approval path and balance', async () => {
    const api = mockApi({ ...shellApis, 'GET /dashboard/summary': empDash, 'GET /workflows/preview': preview, 'POST /requests': { status: 201, body: sampleRequest({ number: 2050 }) }, 'GET /requests/:id': sampleRequest({ number: 2050 }), 'GET /requests/:id/history': { items: [] } });
    renderApp('/requests/new', { role: 'EMPLOYEE' });
    expect(await screen.findByText('Who will approve this')).toBeInTheDocument();
    expect(await screen.findByText('Morgan Manager')).toBeInTheDocument();
    expect(screen.getByText(/Skipped — only if days > 3/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Submit request/ }));
    expect(await screen.findByText('Start date is required')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Start date/), { target: { value: '2030-01-07' } });
    fireEvent.change(screen.getByLabelText(/End date/), { target: { value: '2030-01-09' } });
    expect(screen.getByText('working days', { exact: false })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Family function in Pune' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit request/ }));
    expect(await screen.findByText('Request #2050 submitted')).toBeInTheDocument();
    const post = api.mock.calls.find(([r]) => r.method === 'POST' && r.url.endsWith('/requests'));
    expect(await post[0].json()).toEqual({ type: 'LEAVE', reason: 'Family function in Pune', startDate: '2030-01-07', endDate: '2030-01-09' });
  });

  it('switches to expense fields and maps server field errors', async () => {
    mockApi({ ...shellApis, 'GET /dashboard/summary': { ...empDash, hasManager: false }, 'GET /workflows/preview': { ...preview, type: 'EXPENSE', hasManager: false }, 'POST /requests': { status: 400, body: { message: 'Invalid', fieldErrors: { amount: 'Amount is too large' } } }, 'GET /users': page([users.MANAGER]) });
    renderApp('/requests/new?type=expense', { role: 'EMPLOYEE', preloadedState: { auth: { token: 't', user: { ...users.EMPLOYEE, manager: null }, status: 'authenticated' } } });
    expect(await screen.findByLabelText(/Amount/)).toBeInTheDocument();
    expect((await screen.findAllByText(/Manager steps go to HR/)).length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText(/Amount/), { target: { value: '999' } });
    fireEvent.change(screen.getByLabelText(/Category/), { target: { value: 'TRAVEL' } });
    fireEvent.change(screen.getByLabelText(/Expense date/), { target: { value: '2020-01-01' } });
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Taxi to client' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit request/ }));
    expect(await screen.findByText('Amount is too large')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /Work from home/ }));
    expect(screen.getByLabelText(/Start date/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ask for a manager/ }));
    expect(await screen.findByRole('dialog', { name: 'Ask for a reporting manager' })).toBeInTheDocument();
  });

  it('form helpers', () => {
    expect(VALIDATORS.LEAVE({ startDate: '2030-01-05', endDate: '2030-01-06', reason: 'abcde' }).endDate).toMatch(/working day/);
    expect(VALIDATORS.EXPENSE({ amount: '-1', category: '', expenseDate: '', reason: '' })).toMatchObject({ amount: 'Amount must be greater than 0', category: 'Category is required' });
    expect(toPayload({ type: 'EXPENSE', amount: '12.5', category: 'MEALS', expenseDate: '2026-01-01', reason: ' x ' })).toEqual({ type: 'EXPENSE', reason: 'x', amount: 12.5, category: 'MEALS', expenseDate: '2026-01-01' });
    expect(fromRequest(sampleRequest()).startDate).toBe('2030-01-10');
  });
});

describe('Admin · workflows (M2)', () => {
  const wf = { id: 'w1', requestType: 'LEAVE', name: 'Leave approval', version: 3, inProgress: 2, updatedAt: '2026-12-01T00:00:00Z', steps: [{ id: 's1', name: '', approverType: 'REPORTING_MANAGER', role: null, condition: null, timeout: { value: 48, unit: 'HOURS' } }, { id: 's2', name: 'HR check', approverType: 'ROLE', role: 'HR', condition: { field: 'days', operator: 'gt', value: 3 }, timeout: { value: 24, unit: 'HOURS' } }] };

  it('lists workflow cards with set-up cards for missing types', async () => {
    mockApi({ ...shellApis, 'GET /workflows': page([wf]) });
    renderApp('/admin/workflows', { role: 'ADMIN' });
    expect(await screen.findByText('Leave approval')).toBeInTheDocument();
    expect(screen.getByText('2 in flight', { exact: false })).toBeInTheDocument();
    expect(screen.getAllByText('Set up workflow')).toHaveLength(2);
  });

  it('builder edits, validates, reorders and saves with the version; 409 shows a reload banner', async () => {
    let calls = 0;
    const api = mockApi({ ...shellApis, 'GET /workflows': page([wf]), 'PUT /workflows/:id': () => { calls += 1; return calls === 1 ? { ...wf, version: 4 } : { status: 409, body: { message: 'Changed' } }; } });
    renderApp('/admin/workflows/leave', { role: 'ADMIN' });
    const save = await screen.findByRole('button', { name: /Save workflow/ });
    expect(save).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Move step 2 up' }));
    expect(screen.getByLabelText('Step 1 name')).toHaveValue('HR check');
    fireEvent.change(screen.getByLabelText('Step 2 timeout'), { target: { value: '' } });
    fireEvent.click(save);
    expect(await screen.findByText('Timeout must be a whole number from 1 to 10000')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Step 2 timeout'), { target: { value: '12' } });
    fireEvent.click(screen.getByRole('button', { name: /Add step/ }));
    expect(screen.getByLabelText('Step 3 name')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete step 3' }));
    fireEvent.click(save);
    await waitFor(() => expect(calls).toBe(1));
    const put = api.mock.calls.find(([r]) => r.method === 'PUT');
    const body = await put[0].json();
    expect(body.version).toBe(3);
    expect(body.steps[0]).toMatchObject({ name: 'HR check', approverType: 'ROLE', role: 'HR' });
    fireEvent.change(screen.getByLabelText(/Workflow name/), { target: { value: 'Leave approval v2' } });
    fireEvent.click(screen.getByRole('button', { name: /Save workflow/ }));
    expect(await screen.findByText('Someone else saved this workflow')).toBeInTheDocument();
  });

  it('builder creates a new workflow for an unconfigured type; invalid type is 404', async () => {
    const api = mockApi({ ...shellApis, 'GET /workflows': page([]), 'POST /workflows': { status: 201, body: { ...wf, requestType: 'WFH' } } });
    const { unmount } = renderApp('/admin/workflows/wfh', { role: 'ADMIN' });
    const save = await screen.findByRole('button', { name: /Save workflow/ });
    fireEvent.click(screen.getByRole('switch', { name: /Only run step 1/ }));
    fireEvent.click(save);
    expect(await screen.findByText(/At least one step must always run/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('switch', { name: /Only run step 1/ }));
    fireEvent.change(screen.getByLabelText('Step 1 timeout unit'), { target: { value: 'MINUTES' } });
    fireEvent.click(save);
    await waitFor(() => expect(api.mock.calls.some(([r]) => r.method === 'POST')).toBe(true));
    unmount();
    renderApp('/admin/workflows/bogus', { role: 'ADMIN' });
    expect(await screen.findByText('We can’t find that page')).toBeInTheDocument();
  });

  it('builder helpers mirror the server rules', () => {
    const d = toDraft(wf);
    expect(hasErrors(validateDraft(d))).toBe(false);
    expect(validateDraft({ name: 'x', steps: [] })).toMatchObject({ name: expect.any(String), form: ['A workflow needs at least one step'] });
    expect(validateDraft({ name: 'Good', steps: [{ ...d.steps[0], approverType: 'ROLE', role: null, condition: { field: 'days', operator: 'gt', value: '-1' } }] }).steps[0]).toMatchObject({ approver: 'Choose a role', condition: expect.any(String) });
    expect(toBody(d).steps[1].condition).toEqual({ field: 'days', operator: 'gt', value: 3 });
    expect(runsFor(d.steps[1], { days: 5 })).toBe(true);
    expect(runsFor(d.steps[1], { days: 2 })).toBe(false);
  });
});

describe('Admin · users & manager requests (M2)', () => {
  const people = [
    { ...users.ADMIN, createdAt: '2026-01-01' },
    { ...users.HR, createdAt: '2026-01-01' },
    { ...users.MANAGER, manager: { id: 'u-hr', name: 'Harper HR' }, createdAt: '2026-01-01' },
    { ...users.EMPLOYEE, manager: { id: 'u-mgr', name: 'Morgan Manager' }, createdAt: '2026-01-01' },
    { id: 'u-new', name: 'Nia New', email: 'n@x', role: 'EMPLOYEE', manager: null, leaveBalance: 0, createdAt: '2026-01-01' },
  ];

  it('tree helpers find loops', () => {
    const { roots, children } = buildTree(people);
    expect(roots.map((r) => r.id)).toEqual(expect.arrayContaining(['u-adm', 'u-hr', 'u-new']));
    expect([...descendantsOf('u-hr', children)]).toEqual(expect.arrayContaining(['u-hr', 'u-mgr', 'u-emp']));
  });

  it('edits a user in the drawer: role, leave and manager via the tree', async () => {
    const api = mockApi({ ...shellApis, 'GET /users': page(people), 'PUT /users/:id': people[4] });
    renderApp('/admin/users?hasManager=false', { role: 'ADMIN' });
    expect((await screen.findAllByText('Nia New'))[0]).toBeInTheDocument();
    expect(api.mock.calls.some(([r]) => r.url.includes('hasManager=false'))).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Nia New' }));
    const drawer = await screen.findByRole('dialog', { name: 'Edit user' });
    fireEvent.change(within(drawer).getByLabelText('Role'), { target: { value: 'MANAGER' } });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Increase Leave balance' }));
    const tree = within(drawer).getByRole('tree');
    expect(within(tree).getByText('Eli Employee').closest('[role="treeitem"]')).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(within(tree).getByText('Morgan Manager'));
    fireEvent.keyDown(tree, { key: 'ArrowDown' });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(api.mock.calls.some(([r]) => r.method === 'PUT')).toBe(true));
    const put = api.mock.calls.find(([r]) => r.method === 'PUT');
    expect(await put[0].json()).toEqual({ role: 'MANAGER', managerId: 'u-mgr', leaveBalance: 0.5 });
  });

  it('decides manager requests (reject needs a comment)', async () => {
    const mr = { id: 'm1', employee: { id: 'u-new', name: 'Nia New' }, requestedManager: { id: 'u-mgr', name: 'Morgan Manager', role: 'MANAGER' }, previousManager: null, reason: 'Joined the team', status: 'PENDING', createdAt: new Date().toISOString() };
    const api = mockApi({ ...shellApis, 'GET /manager-change-requests': page([mr, { ...mr, id: 'm2', status: 'APPROVED', decidedBy: { name: 'Ada Admin' }, decidedAt: new Date().toISOString(), decisionComment: 'ok' }]), 'POST /manager-change-requests/:id/decision': { ...mr, status: 'REJECTED' } });
    renderApp('/admin/manager-requests', { role: 'ADMIN' });
    expect(await screen.findByText('“Joined the team”')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Reject/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Reject manager change' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));
    expect(await within(dialog).findByText('A comment is required to reject')).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/Comment/), { target: { value: 'Wrong team' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));
    await waitFor(() => expect(api.mock.calls.some(([r]) => r.url.includes('/decision'))).toBe(true));
    fireEvent.click(screen.getByRole('tab', { name: 'Decided' }));
    expect(await screen.findByText(/by Ada Admin/)).toBeInTheDocument();
  });
});
