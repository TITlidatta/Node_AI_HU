import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderApp, shellApis } from '../../test/app';
import { mockApi, page, sampleRequest, users } from '../../test/utils';
import { toCsv } from './AllRequestsPage_4';
import { heatLevel } from './AnalyticsPage_4';

const base = (role) => ({ role, user: users[role], unreadNotifications: 0 });
const series = [1, 2, 3, 2, 4, 3, 5];

describe('Dashboards (M4)', () => {
  it('employee: stats, no-manager banner and recent requests', async () => {
    mockApi({ ...shellApis, 'GET /users': page([users.MANAGER]), 'POST /manager-change-requests': { status: 201, body: {} }, 'GET /dashboard/summary': { ...base('EMPLOYEE'), kind: 'EMPLOYEE', hasManager: false, managerRequest: { status: 'REJECTED', decisionComment: 'Pick another' }, stats: { openRequests: 2, sentBack: 1, leave: { used: 2, pending: 3, available: 15, total: 20, balance: 18 }, approvedThisYear: 4, rejectedThisYear: 1, nextLeave: { id: 'n', number: 9, startDate: '2030-01-07', endDate: '2030-01-09', days: 3, status: 'APPROVED' } }, recent: [sampleRequest({ number: 9 })], latest: sampleRequest({ number: 9 }) } });
    renderApp('/dashboard', { role: 'EMPLOYEE' });
    expect(await screen.findByText('You have 2 open requests.')).toBeInTheDocument();
    expect(screen.getByText('1 need your changes')).toBeInTheDocument();
    expect(screen.getByText(/Pick another/)).toBeInTheDocument();
    expect(screen.getByText('Jan 7–9')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ask for a manager/ }));
    expect(await screen.findByRole('dialog', { name: 'Ask for a reporting manager' })).toBeInTheDocument();
  });

  it('employee with a pending manager request', async () => {
    mockApi({ ...shellApis, 'GET /dashboard/summary': { ...base('EMPLOYEE'), kind: 'EMPLOYEE', hasManager: false, managerRequest: { status: 'PENDING', requestedManager: { name: 'Priya Nair' }, createdAt: new Date().toISOString() }, stats: { openRequests: 0, sentBack: 0, leave: { used: 0, pending: 0, available: 0, total: 0, balance: 0 }, approvedThisYear: 0, rejectedThisYear: 0, nextLeave: null }, recent: [], latest: null } });
    renderApp('/dashboard', { role: 'EMPLOYEE' });
    expect(await screen.findByText('Manager request sent')).toBeInTheDocument();
    expect(screen.getByText('No requests yet')).toBeInTheDocument();
  });

  it('manager: queue, team out and delegation', async () => {
    const monday = new Date();
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    const days = Array.from({ length: 5 }, (_, i) => ({ date: new Date(monday.getTime() + i * 86400000).toISOString(), people: i === 1 ? [{ id: 'p', name: 'Jane Wilson' }] : [] }));
    mockApi({ ...shellApis, 'GET /dashboard/summary': { ...base('MANAGER'), kind: 'MANAGER', waiting: { count: 7, over24h: 2, trend: 1, series }, avgDecision: { hours: 5.2, decisions: 4, changePct: -10, series }, teamOut: { count: 1, days }, delegation: { id: 'd', delegate: { id: 'h', name: 'Harper HR' }, startDate: new Date().toISOString(), endDate: '2030-01-01', active: true }, queue: [sampleRequest({ number: 1 }), sampleRequest({ id: 'r2', number: 2, viaDelegation: true, currentStep: { index: 0, approver: { name: 'Priya Nair' } } })] } });
    renderApp('/dashboard', { role: 'MANAGER' });
    expect(await screen.findByText('7 requests waiting for your decision.')).toBeInTheDocument();
    expect(screen.getByText('2 over 24 h')).toBeInTheDocument();
    expect(screen.getByText('for Priya')).toBeInTheDocument();
    expect(screen.getByText(/5 more requests in your inbox/)).toBeInTheDocument();
    expect(screen.getAllByText('Harper').length + screen.getAllByText('Harper HR').length).toBeGreaterThan(0);
  });

  it('admin: setup cards, org stats, longest waiting and status mix', async () => {
    mockApi({ ...shellApis, 'GET /dashboard/summary': { ...base('ADMIN'), kind: 'ORG', requests: { count: 12, changePct: 20, series }, pending: { count: 3, over24h: 0, newThisWeek: 2, series }, avgDecision: { hours: null, decisions: 0, changePct: null, series: [null, null] }, escalations: { count: 1, change: -1, series }, byType: { LEAVE: 6, WFH: 4, EXPENSE: 2 }, statusMix: { PENDING: 3, APPROVED: 8, REJECTED: 1, SENT_BACK: 0, WITHDRAWN: 0, CANCELLED: 0 }, longestWaiting: [{ ...sampleRequest({ number: 4 }), waitingHours: 30 }], admin: { workflows: 2, users: 10, managerRequests: 1, noManager: 2 } } });
    renderApp('/dashboard', { role: 'ADMIN' });
    expect(await screen.findByText('1 type(s) not set up')).toBeInTheDocument();
    expect(screen.getByText('3 requests pending across the organisation.')).toBeInTheDocument();
    expect(screen.getByText('30 h')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Pending 3, Approved 8, Rejected 1/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /New request/ })).not.toBeInTheDocument();
  });

  it('dashboard error offers a retry', async () => {
    mockApi({ ...shellApis, 'GET /dashboard/summary': { status: 500, body: { message: 'boom' } } });
    renderApp('/dashboard', { role: 'HR' });
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

describe('Oversight (M4)', () => {
  it('all requests: requester column, deep-linked filters, CSV export', async () => {
    global.URL.createObjectURL = jest.fn(() => 'blob:x');
    global.URL.revokeObjectURL = jest.fn();
    const api = mockApi({ ...shellApis, 'GET /requests/all': page([sampleRequest({ number: 5 })]) });
    renderApp('/requests/all?status=PENDING', { role: 'HR' });
    expect(await screen.findByText('Leave · Jan 10–12')).toBeInTheDocument();
    expect(screen.getByText('Requester')).toBeInTheDocument();
    expect(api.mock.calls.some(([r]) => r.url.includes('/requests/all') && r.url.includes('status=PENDING'))).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Export CSV/ }));
    expect(global.URL.createObjectURL).toHaveBeenCalled();
    expect(toCsv([sampleRequest({ number: 5, reason: 'He said "hi"' })])).toMatch(/"#5","Leave","Eli Employee".*"He said ""hi"""/);
  });

  it('audit: request-number search, system rows, details panel', async () => {
    const entries = [
      { id: 'e1', entityType: 'REQUEST', entityId: 'r1', action: 'APPROVE', actor: { name: 'Morgan Manager' }, onBehalfOf: { name: 'Priya Nair' }, isSystem: false, fromStatus: 'PENDING', toStatus: 'APPROVED', stepIndex: 0, comment: 'ok', details: { step: 'Manager review' }, request: { id: 'r1', number: 2041, type: 'LEAVE', startDate: '2030-01-07', endDate: '2030-01-09' }, createdAt: '2029-12-20T10:00:00Z' },
      { id: 'e2', entityType: 'USER', entityId: 'u1', action: 'USER_UPDATED', actor: null, isSystem: true, details: null, stepIndex: null, createdAt: '2029-12-21T10:00:00Z' },
    ];
    const api = mockApi({ ...shellApis, 'GET /audit': page(entries) });
    renderApp('/audit', { role: 'ADMIN' });
    expect(await screen.findByRole('link', { name: '#2041 · Leave' })).toHaveAttribute('href', '/requests/2041');
    expect(screen.getByText('for Priya Nair')).toBeInTheDocument();
    expect(screen.getByText('System')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '#2041' } });
    await waitFor(() => expect(api.mock.calls.some(([r]) => r.url.includes('requestNumber=2041'))).toBe(true), { timeout: 2000 });
    fireEvent.click(screen.getAllByRole('button', { name: 'Show details' })[0]);
    expect(screen.getByRole('region', { name: 'Entry details' })).toHaveTextContent('Manager review');
  });

  it('analytics: line chart, rejection bars, heatmap, slowest', async () => {
    const api = mockApi({ ...shellApis, 'GET /analytics': { weeks: 12, avgApproval: { series: [{ weekStart: '2029-11-05', hours: 10 }, { weekStart: '2029-11-12', hours: null }, { weekStart: '2029-11-19', hours: 6 }, { weekStart: '2029-11-26', hours: 8 }], changePct: -25 }, rejectionRate: [{ type: 'LEAVE', rejected: 1, total: 4, pct: 25 }], heatmap: { weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], rows: [{ id: 'm', name: 'Morgan Manager', role: 'MANAGER', decisions: 4, medianHours: 9, byWeekday: [2, null, 30, 8, 13] }] }, slowest: [{ id: 'm', name: 'Morgan Manager', role: 'MANAGER', decisions: 4, medianHours: 9 }] } });
    renderApp('/analytics', { role: 'HR' });
    expect(await screen.findByRole('img', { name: /Average approval time per week/ })).toBeInTheDocument();
    expect(screen.getByText('25%')).toBeInTheDocument();
    expect(screen.getByLabelText('Morgan Manager, Wed: 30 h')).toHaveClass('heat-4');
    fireEvent.click(screen.getByRole('radio', { name: '26 w' }));
    await waitFor(() => expect(api.mock.calls.some(([r]) => r.url.includes('weeks=26'))).toBe(true));
    expect([heatLevel(null), heatLevel(1), heatLevel(5), heatLevel(20), heatLevel(40)]).toEqual([0, 1, 2, 3, 4]);
  });

  it('notifications page: groups, mark read, open link, load more', async () => {
    const n = (id, read, daysAgo = 0) => ({ id, type: 'ASSIGNMENT', title: `Title ${id}`, message: 'm', read, link: '/requests/2041', createdAt: new Date(Date.now() - daysAgo * 86400000).toISOString() });
    const api = mockApi({
      'GET /requests/inbox': shellApis['GET /requests/inbox'],
      'GET /notifications': (req, url) => (url.searchParams.get('page') === '2' ? { items: [n('c', true, 3)], page: 2, size: 15, totalItems: 3, totalPages: 2, unreadCount: 1 } : { items: [n('a', false), n('b', true, 2)], page: 1, size: url.searchParams.get('size') === '10' ? 10 : 15, totalItems: 3, totalPages: 2, unreadCount: 1 }),
      'POST /notifications/:id/read': { id: 'a', read: true },
      'POST /notifications/read-all': { updated: 1 },
      'GET /requests/:id': sampleRequest({ number: 2041 }),
      'GET /requests/:id/history': { items: [] },
    });
    renderApp('/notifications', { role: 'EMPLOYEE' });
    expect(await screen.findByRole('region', { name: 'Today' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Earlier' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('Title c')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /Mark all read/ })[0]);
    await waitFor(() => expect(api.mock.calls.some(([r]) => r.url.endsWith('/read-all'))).toBe(true));
    fireEvent.click(screen.getByText('Title a'));
    await waitFor(() => expect(api.mock.calls.some(([r]) => r.url.endsWith('/notifications/a/read'))).toBe(true));
    expect(await screen.findByRole('heading', { name: /Leave · Jan 10–12/ })).toBeInTheDocument();
  });

  it('bell dropdown lists notifications and links to the page', async () => {
    mockApi({ ...shellApis, 'GET /notifications': { items: [{ id: 'a', type: 'ESCALATION', title: 'Escalated to you', message: 'm', read: false, createdAt: new Date().toISOString() }], page: 1, size: 10, totalItems: 1, totalPages: 1, unreadCount: 1 }, 'GET /dashboard/summary': { status: 500, body: {} }, 'POST /notifications/:id/read': {} });
    renderApp('/dashboard', { role: 'HR' });
    const bell = await screen.findByRole('button', { name: 'Notifications, 1 unread' });
    fireEvent.click(bell);
    const panel = screen.getByRole('dialog', { name: 'Notifications' });
    expect(within(panel).getByText('Escalated to you')).toBeInTheDocument();
    fireEvent.click(within(panel).getByText('Escalated to you'));
    expect(screen.queryByRole('dialog', { name: 'Notifications' })).not.toBeInTheDocument();
  });
});
