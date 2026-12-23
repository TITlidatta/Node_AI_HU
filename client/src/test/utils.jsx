/* Test helpers: render with a real store + router, and a tiny fetch router for RTK Query. */
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { makeStore } from '../app/store_1';

export const users = {
  EMPLOYEE: { id: 'u-emp', name: 'Eli Employee', email: 'employee1@approveit.test', role: 'EMPLOYEE', manager: { id: 'u-mgr', name: 'Morgan Manager', email: 'm@x.test' }, leaveBalance: 20 },
  MANAGER: { id: 'u-mgr', name: 'Morgan Manager', email: 'manager1@approveit.test', role: 'MANAGER', manager: null, leaveBalance: 0 },
  HR: { id: 'u-hr', name: 'Harper HR', email: 'hr@approveit.test', role: 'HR', manager: null, leaveBalance: 0 },
  ADMIN: { id: 'u-adm', name: 'Ada Admin', email: 'admin@approveit.test', role: 'ADMIN', manager: null, leaveBalance: 0 },
};

export const authState = (role) => (role ? { token: 'tkn', user: users[role], status: 'authenticated' } : { token: null, user: null, status: 'anonymous' });

/**
 * @param {JSX.Element} ui
 * @param {{ role?: string, route?: string, path?: string, preloadedState?: object, extraRoutes?: JSX.Element }} [opts]
 */
export function renderWithProviders(ui, { role, route = '/', path = '*', preloadedState = {}, extraRoutes = null } = {}) {
  const store = makeStore({ auth: authState(role), ...preloadedState });
  const result = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path={path} element={ui} />
          {extraRoutes}
        </Routes>
      </MemoryRouter>
    </Provider>
  );
  return { store, ...result };
}

export const page = (items, extra = {}) => ({ items, page: 1, size: 10, totalItems: items.length, totalPages: 1, sort: 'createdAt,desc', ...extra });

/**
 * Replaces global.fetch with a router: { 'GET /requests': body | (req, url) => body | { status, body } }.
 * Unmatched calls return 404. Returns the jest mock so tests can inspect calls.
 */
export function mockApi(routes) {
  const fn = jest.fn(async (input) => {
    const req = input instanceof Request ? input : new Request(input);
    const url = new URL(req.url);
    const path = url.pathname.replace(/^\/api\/v1/, '');
    const key = `${req.method} ${path}`;
    const match = Object.keys(routes).find((k) => {
      if (k === key) return true;
      const [m, p] = k.split(' ');
      if (m !== req.method) return false;
      const rx = new RegExp(`^${p.replace(/:[^/]+/g, '[^/]+')}$`);
      return rx.test(path);
    });
    if (!match) return new Response(JSON.stringify({ status: 404, code: 'NOT_FOUND', message: `No mock for ${key}` }), { status: 404, headers: { 'Content-Type': 'application/json' } });
    let handler = routes[match];
    if (typeof handler === 'function') handler = await handler(req, url);
    const isWrapped = handler && typeof handler === 'object' && 'status' in handler && 'body' in handler;
    const status = isWrapped ? handler.status : 200;
    const body = isWrapped ? handler.body : handler;
    if (status === 204) return new Response(null, { status });
    return new Response(JSON.stringify(body ?? {}), { status, headers: { 'Content-Type': 'application/json' } });
  });
  global.fetch = fn;
  return fn;
}

export const sampleRequest = (overrides = {}) => ({
  id: 'r1',
  type: 'LEAVE',
  status: 'PENDING',
  owner: { id: 'u-emp', name: 'Eli Employee', email: 'employee1@approveit.test' },
  startDate: '2030-01-10T00:00:00.000Z',
  endDate: '2030-01-12T00:00:00.000Z',
  days: 3,
  amount: null,
  category: null,
  expenseDate: null,
  reason: 'Family trip',
  totalSteps: 2,
  currentStep: { index: 0, name: 'Manager review', approver: { id: 'u-mgr', name: 'Morgan Manager' }, deadline: '2030-01-01T00:00:00.000Z', escalated: false },
  steps: [
    { index: 0, name: 'Manager review', status: 'IN_PROGRESS', assignee: { id: 'u-mgr', name: 'Morgan Manager' }, escalated: false },
    { index: 1, name: 'HR review', status: 'WAITING', assignee: null, escalated: false },
  ],
  lastComment: null,
  version: 0,
  createdAt: '2029-12-20T10:00:00.000Z',
  updatedAt: '2029-12-20T10:00:00.000Z',
  allowedActions: [],
  viewer: { isOwner: false, isApprover: false, onBehalfOf: null },
  ...overrides,
});
