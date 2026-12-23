import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderApp, shellApis } from '../../test/app';
import { mockApi, page, sampleRequest, users } from '../../test/utils';
import { stepState } from '../organisms/ApprovalStepper_3';
import { describeEntry } from '../organisms/AuditTimeline_3';
import { nextStepText } from '../organisms/DecisionDialog_3';
import { windowState } from './DelegationsPage_3';

const history = [
  { id: 'h1', action: 'CREATED', actor: { name: 'Eli Employee' }, isSystem: false, toStatus: 'PENDING', details: { step: 'Manager review' }, createdAt: '2029-12-20T10:00:00Z' },
  { id: 'h2', action: 'ESCALATE', actor: null, isSystem: true, details: { from: { name: 'Morgan Manager' }, to: { name: 'Harper HR' } }, createdAt: '2029-12-22T10:00:00Z' },
];
const approverView = sampleRequest({ number: 2041, allowedActions: ['APPROVE', 'REJECT', 'SEND_BACK'], requesterContext: { leaveBalance: 20, leaveAvailable: 12, approvedThisYear: 3, rejectedThisYear: 1, teamOverlap: [{ name: 'Jane Wilson', startDate: '2030-01-11', endDate: '2030-01-11', status: 'APPROVED' }] } });

describe('Request detail (M3)', () => {
  it('approver approves with the A shortcut and sees context', async () => {
    const api = mockApi({ ...shellApis, 'GET /requests/:id': approverView, 'GET /requests/:id/history': { items: history }, 'POST /requests/:id/actions': { ...approverView, status: 'APPROVED' } });
    renderApp('/requests/2041', { role: 'MANAGER' });
    expect(await screen.findByText('About the requester')).toBeInTheDocument();
    expect(screen.getByText('12 / 20 d')).toBeInTheDocument();
    expect(screen.getByText('Jane Wilson')).toBeInTheDocument();
    expect(await screen.findByText(/escalated the request from Morgan Manager to Harper HR/)).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'a' });
    const dialog = await screen.findByRole('dialog', { name: 'Approve request' });
    expect(within(dialog).getByText(/It moves to HR review/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(api.mock.calls.some(([r]) => r.url.endsWith('/requests/2041/actions'))).toBe(true));
    const call = api.mock.calls.find(([r]) => r.url.endsWith('/actions'));
    expect(await call[0].json()).toEqual({ action: 'APPROVE', comment: '', version: 0 });
  });

  it('reject needs a comment; a 409 shows who acted first', async () => {
    mockApi({ ...shellApis, 'GET /requests/:id': approverView, 'GET /requests/:id/history': { items: [...history, { id: 'h3', action: 'APPROVE', actor: { name: 'Harper HR' }, toStatus: 'APPROVED', fromStatus: 'PENDING', createdAt: '2029-12-23T10:00:00Z' }] }, 'POST /requests/:id/actions': { status: 409, body: { message: 'This request was changed by someone else.' } } });
    renderApp('/requests/2041', { role: 'MANAGER' });
    fireEvent.click(await screen.findByRole('button', { name: /^Reject$/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Reject request' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject request' }));
    expect(await within(dialog).findByText(/A comment is required to reject/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Dates clash with release' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject request' }));
    expect(await screen.findByText('Someone already acted on this request')).toBeInTheDocument();
    expect(screen.getAllByText('Harper HR').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  });

  it('delegate sees the banner; owner of a sent-back request can edit & resubmit', async () => {
    const delegated = { ...approverView, currentStep: { ...approverView.currentStep, approver: { id: 'u-other', name: 'Priya Nair' } } };
    mockApi({ ...shellApis, 'GET /requests/:id': delegated, 'GET /requests/:id/history': { items: [] } });
    const { unmount } = renderApp('/requests/2041', { role: 'HR' });
    expect(await screen.findByText(/You’re acting for/)).toBeInTheDocument();
    unmount();

    const sentBack = sampleRequest({ number: 2041, status: 'SENT_BACK', lastComment: 'Please shorten', allowedActions: ['RESUBMIT', 'WITHDRAW'], currentStep: null, ownerBalance: { leaveBalance: 20, leaveAvailable: 17 }, steps: [{ index: 0, name: 'Manager review', status: 'IN_PROGRESS', decidedBy: { id: 'u-mgr', name: 'Morgan Manager' }, decidedAt: '2029-12-21T10:00:00Z' }, { index: 1, name: 'HR review', status: 'WAITING' }] });
    const api = mockApi({ ...shellApis, 'GET /requests/:id': sentBack, 'GET /requests/:id/history': { items: [] }, 'GET /workflows/preview': { configured: true, hasManager: true, steps: [], skipped: [], name: 'Leave' }, 'PUT /requests/:id': { ...sentBack, status: 'PENDING' } });
    renderApp('/requests/2041', { role: 'EMPLOYEE' });
    expect(await screen.findByText('Morgan Manager sent this back for changes')).toBeInTheDocument();
    expect(screen.getByText('“Please shorten”')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /Edit & resubmit/ })[0]);
    expect(await screen.findByText('Morgan Manager asked for changes')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Shorter family trip' } });
    fireEvent.click(screen.getByRole('button', { name: /Resubmit/ }));
    await waitFor(() => expect(api.mock.calls.some(([r]) => r.method === 'PUT')).toBe(true));
    const put = api.mock.calls.find(([r]) => r.method === 'PUT');
    expect(await put[0].json()).toMatchObject({ version: 0, type: 'LEAVE', reason: 'Shorter family trip' });
  });

  it('owner withdraws; unknown request is a 404; edit page refuses non-editable requests', async () => {
    const mine = sampleRequest({ number: 7, allowedActions: ['WITHDRAW'] });
    const api = mockApi({ ...shellApis, 'GET /requests/:id': (req) => (req.url.endsWith('/404') ? { status: 404, body: { message: 'nope' } } : mine), 'GET /requests/:id/history': { items: [] }, 'POST /requests/:id/withdraw': { ...mine, status: 'WITHDRAWN' } });
    const { unmount } = renderApp('/requests/7', { role: 'EMPLOYEE' });
    fireEvent.click(await screen.findByRole('button', { name: /Withdraw/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Withdraw this request?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Withdraw' }));
    await waitFor(() => expect(api.mock.calls.some(([r]) => r.url.endsWith('/withdraw'))).toBe(true));
    unmount();
    const second = renderApp('/requests/404', { role: 'EMPLOYEE' });
    expect(await screen.findByText('We can’t find that page')).toBeInTheDocument();
    second.unmount();
    renderApp('/requests/7/edit', { role: 'EMPLOYEE' });
    expect(await screen.findByText('This request can’t be edited')).toBeInTheDocument();
  });

  it('pure helpers', () => {
    const r = { status: 'REJECTED' };
    expect(stepState({ status: 'IN_PROGRESS', decidedBy: { id: 1 } }, r)).toBe('rejected');
    expect(stepState({ status: 'IN_PROGRESS' }, { status: 'WITHDRAWN' })).toBe('stopped');
    expect(stepState({ status: 'IN_PROGRESS', escalated: true }, { status: 'PENDING' })).toBe('escalated');
    expect(stepState({ status: 'WAITING' }, r)).toBe('waiting');
    expect(describeEntry({ action: 'CANCEL', actor: { name: 'A' }, details: { leaveRestored: 2 } }).rest).toMatch(/2 days restored/);
    expect(describeEntry({ action: 'MYSTERY', actor: null }).who).toBe('Someone');
    expect(nextStepText({ type: 'LEAVE', days: 2, owner: { name: 'Eli E' }, steps: [{ status: 'IN_PROGRESS' }] })).toMatch(/2 days will be deducted from Eli/);
    expect(nextStepText({ type: 'WFH', currentStep: { index: 0 }, totalSteps: 2 })).toBe('It moves to step 2 of 2.');
    expect(nextStepText({ type: 'WFH', steps: [] })).toBe('This is the final approval.');
    const now = Date.parse('2030-01-05T12:00:00Z');
    expect(windowState({ startDate: '2030-01-10', endDate: '2030-01-12' }, now).state).toBe('scheduled');
    expect(windowState({ startDate: '2030-01-01', endDate: '2030-01-02' }, now).state).toBe('ended');
    expect(windowState({ startDate: '2030-01-04', endDate: '2030-01-06' }, now).state).toBe('active');
  });
});

describe('Approval inbox (M3)', () => {
  const rows = [
    sampleRequest({ id: 'a', number: 1, owner: { id: 'x', name: 'Alex Smith' } }),
    sampleRequest({ id: 'b', number: 2, owner: { id: 'y', name: 'Jane Wilson' }, viaDelegation: true, currentStep: { index: 0, name: 'Manager review', approver: { id: 'p', name: 'Priya Nair' }, deadline: '2099-01-01T00:00:00Z' } }),
  ];

  it('tabs, keyboard navigation, quick approve and bulk approve', async () => {
    const api = mockApi({ ...shellApis, 'GET /requests/inbox': (req, url) => (url.searchParams.get('size') === '1' ? shellApis['GET /requests/inbox'] : { ...page(rows), counts: { mine: 1, delegated: 1 } }), 'POST /requests/:id/actions': { status: 'APPROVED' } });
    renderApp('/inbox', { role: 'MANAGER' });
    expect(await screen.findByText('Alex Smith')).toBeInTheDocument();
    expect(screen.getByText('for Priya')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'j' });
    fireEvent.keyDown(document, { key: 'k' });
    fireEvent.keyDown(document, { key: 'a' });
    const dialog = await screen.findByRole('dialog', { name: 'Approve request' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(api.mock.calls.some(([r]) => r.url.endsWith('/requests/1/actions'))).toBe(true));
    fireEvent.click(screen.getByLabelText('Select Alex Smith’s request'));
    fireEvent.click(screen.getByLabelText('Select Jane Wilson’s request'));
    fireEvent.click(screen.getByRole('button', { name: /Approve all/ }));
    await waitFor(() => expect(api.mock.calls.filter(([r]) => r.url.endsWith('/actions')).length).toBe(3));
    fireEvent.click(screen.getByRole('tab', { name: 'Decided' }));
    await waitFor(() => expect(api.mock.calls.some(([r]) => r.url.includes('scope=decided'))).toBe(true));
  });

  it('inbox zero', async () => {
    mockApi({ ...shellApis, 'GET /requests/inbox': { ...page([]), counts: { mine: 0, delegated: 0 } } });
    renderApp('/inbox', { role: 'HR' });
    expect(await screen.findByText('You’re all caught up')).toBeInTheDocument();
  });
});

describe('Delegations (M3)', () => {
  it('lists, creates and ends delegations', async () => {
    const today = new Date();
    const later = new Date(Date.now() + 5 * 86400000);
    const d = { id: 'd1', delegator: { id: 'u-mgr', name: 'Morgan Manager' }, delegate: { id: 'u-hr', name: 'Harper HR' }, startDate: today.toISOString(), endDate: later.toISOString(), reason: 'Leave', actedOnBehalf: 2 };
    const api = mockApi({ ...shellApis, 'GET /delegations': page([d]), 'GET /users': page([users.HR, users.MANAGER]), 'POST /delegations': { status: 201, body: d }, 'DELETE /delegations/:id': { status: 204, body: null } });
    renderApp('/delegations', { role: 'MANAGER' });
    expect(await screen.findByText('2 decisions made for you')).toBeInTheDocument();
    expect(screen.getByText('You’re delegating now')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'End now' }));
    const confirm = await screen.findByRole('dialog', { name: 'End this delegation now?' });
    fireEvent.click(within(confirm).getByRole('button', { name: 'End delegation' }));
    await waitFor(() => expect(api.mock.calls.some(([r]) => r.method === 'DELETE')).toBe(true));
    fireEvent.click(screen.getAllByRole('button', { name: /New delegation/ })[0]);
    const dialog = await screen.findByRole('dialog', { name: 'Delegate your approvals' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Start delegation' }));
    expect(await within(dialog).findByText('Delegate is required')).toBeInTheDocument();
    const box = within(dialog).getByRole('combobox');
    fireEvent.focus(box);
    fireEvent.mouseDown(await within(dialog).findByText('Harper HR'));
    fireEvent.change(within(dialog).getByLabelText(/Until/), { target: { value: later.toISOString().slice(0, 10) } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Start delegation' }));
    await waitFor(() => expect(api.mock.calls.some(([r]) => r.method === 'POST' && r.url.endsWith('/delegations'))).toBe(true));
  });
});
