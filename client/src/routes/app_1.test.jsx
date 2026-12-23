import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderApp, shellApis } from '../test/app';
import { mockApi, users } from '../test/utils';
import { getToken } from '../services/tokenStorage_1';

const dashboard = (role) => ({ role, user: users[role], unreadNotifications: 0, kind: 'EMPLOYEE', hasManager: true, stats: { openRequests: 0, sentBack: 0, leave: { used: 0, pending: 0, available: 20, total: 20, balance: 20 }, approvedThisYear: 0, rejectedThisYear: 0, nextLeave: null }, recent: [], latest: null, managerRequest: null });

describe('routing, guards and auth (M1)', () => {
  it('anonymous users are sent to /login; signing in lands on the dashboard', async () => {
    mockApi({
      ...shellApis,
      'POST /auth/login': { token: 'jwt', user: users.EMPLOYEE },
      'GET /dashboard/summary': dashboard('EMPLOYEE'),
    });
    renderApp('/requests');
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Employee/ }));
    expect(screen.getByLabelText(/Work email/)).toHaveValue('alex.smith@approveit.test');
    fireEvent.click(screen.getByRole('button', { name: /Sign in/ }));
    await waitFor(() => expect(getToken()).toBe('jwt'));
    expect(await screen.findByRole('heading', { name: 'My Requests' })).toBeInTheDocument();
  });

  it('shows inline validation and the server error on bad credentials', async () => {
    mockApi({ 'POST /auth/login': { status: 401, body: { status: 401, message: 'Invalid email or password' } } });
    renderApp('/login');
    const submit = await screen.findByRole('button', { name: /Sign in/ });
    fireEvent.click(submit);
    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Work email/), { target: { value: 'a@b.co' } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'nope' } });
    fireEvent.click(submit);
    expect(await screen.findByText(/Invalid email or password\. Check both/)).toBeInTheDocument();
  });

  it('register checks the email, creates the account and signs in', async () => {
    const api = mockApi({
      ...shellApis,
      'GET /auth/email-available': (req, url) => ({ available: url.searchParams.get('email') !== 'taken@x.co' }),
      'POST /auth/register': { status: 201, body: users.EMPLOYEE },
      'POST /auth/login': { token: 'jwt2', user: { ...users.EMPLOYEE, manager: null } },
      'GET /dashboard/summary': { ...dashboard('EMPLOYEE'), hasManager: false },
    });
    renderApp('/register');
    const email = await screen.findByLabelText(/Work email/);
    fireEvent.change(email, { target: { value: 'taken@x.co' } });
    fireEvent.blur(email);
    expect(await screen.findByText('This email is already registered')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Full name/), { target: { value: 'Alex Smith' } });
    fireEvent.change(email, { target: { value: 'new@x.co' } });
    fireEvent.blur(email);
    expect(await screen.findByText('Email is available')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'Secret@123' } });
    fireEvent.change(screen.getByLabelText(/Confirm password/), { target: { value: 'Secret@123' } });
    expect(screen.getByText('Strength: Strong')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('You don’t have a reporting manager yet')).toBeInTheDocument();
    const reg = api.mock.calls.find(([r]) => r.url.endsWith('/auth/register'));
    expect(await reg[0].json()).toEqual({ name: 'Alex Smith', email: 'new@x.co', password: 'Secret@123' });
  });

  it('role guard sends people to the 403 page; unknown URLs show 404', async () => {
    mockApi(shellApis);
    const { unmount } = renderApp('/admin/users', { role: 'EMPLOYEE' });
    expect(await screen.findByRole('heading', { name: 'This page isn’t for your role' })).toBeInTheDocument();
    expect(screen.getByText('Signed in as')).toBeInTheDocument();
    unmount();
    renderApp('/nope', { role: 'ADMIN' });
    expect(await screen.findByRole('heading', { name: 'We can’t find that page' })).toBeInTheDocument();
  });

  it('signed-in users skip the login page; restoring shows the loader', async () => {
    mockApi({ ...shellApis, 'GET /dashboard/summary': dashboard('EMPLOYEE') });
    const { unmount } = renderApp('/login', { role: 'EMPLOYEE' });
    expect(await screen.findByRole('heading', { name: /Eli/ })).toBeInTheDocument();
    unmount();
    renderApp('/dashboard', { preloadedState: { auth: { token: 't', user: null, status: 'restoring' } } });
    expect(screen.getByText('Restoring your session')).toBeInTheDocument();
  });

  it('app shell: role links, inbox count, user menu, theme and sign out', async () => {
    mockApi({ ...shellApis, 'GET /dashboard/summary': { ...dashboard('MANAGER'), kind: 'MANAGER', waiting: { count: 0, over24h: 0, trend: 0, series: [] }, avgDecision: { hours: null, decisions: 0, changePct: null, series: [] }, teamOut: { count: 0, days: [] }, delegation: null, queue: [] }, 'POST /auth/logout': { status: 204, body: null } });
    renderApp('/dashboard', { role: 'MANAGER' });
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: /Inbox/ })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();
    expect(await within(nav).findByLabelText('2 waiting')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Account menu/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Dark mode/ }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }));
    const drawer = screen.getByRole('dialog', { name: 'Navigation' });
    expect(within(drawer).getByRole('link', { name: /Notifications/ })).toBeInTheDocument();
    fireEvent.click(within(drawer).getByRole('button', { name: /Sign out/ }));
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  });

  it('health page shows API and database status', async () => {
    mockApi({ 'GET /health': { status: 'UP', database: 'UP', version: '1.0.0', uptimeSeconds: 7300, timestamp: new Date().toISOString() } });
    renderApp('/health');
    expect(await screen.findByText('All systems operational')).toBeInTheDocument();
    expect(screen.getByText(/Version 1.0.0 · up 2 h 2 min/)).toBeInTheDocument();
  });
});
