import { makeStore } from '../app/store_1';
import { authApi } from '../features/auth/authApi_1';
import { requestsApi } from '../features/requests/requestsApi_2';
import { setToken, getToken } from '../services/tokenStorage_1';
import { mockApi, users } from '../test/utils';

describe('RTK Query base query (1.2)', () => {
  it('attaches the JWT from the token helper to every call', async () => {
    setToken('secret-token');
    const fetchMock = mockApi({ 'GET /requests': { items: [], page: 1, size: 10, totalItems: 0, totalPages: 1 } });
    const store = makeStore();
    await store.dispatch(requestsApi.endpoints.getMyRequests.initiate({ status: 'PENDING', search: '' }));
    const req = fetchMock.mock.calls[0][0];
    expect(req.headers.get('Authorization')).toBe('Bearer secret-token');
    expect(req.url).toContain('status=PENDING');
    expect(req.url).not.toContain('search=');
  });

  it('on 401: clears the token, signs out and shows an error toast', async () => {
    setToken('expired');
    mockApi({ 'GET /requests': { status: 401, body: { status: 401, code: 'UNAUTHENTICATED', message: 'Your session has expired' } } });
    const store = makeStore({ auth: { token: 'expired', user: users.EMPLOYEE, status: 'authenticated' } });
    const res = await store.dispatch(requestsApi.endpoints.getMyRequests.initiate({}));
    expect(res.error).toMatchObject({ status: 401, message: 'Your session has expired' });
    expect(getToken()).toBeNull();
    expect(store.getState().auth.status).toBe('anonymous');
    expect(store.getState().toasts.visible[0]).toMatchObject({ variant: 'error', message: 'Your session has expired' });
  });

  it('silent endpoints do not toast', async () => {
    mockApi({});
    const store = makeStore();
    await store.dispatch(authApi.endpoints.checkEmail.initiate('a@b.c'));
    expect(store.getState().toasts.visible).toHaveLength(0);
  });

  it('login stores the token and signs in; logout clears everything', async () => {
    mockApi({
      'POST /auth/login': { token: 'new-token', user: users.MANAGER },
      'POST /auth/logout': { status: 204, body: null },
    });
    const store = makeStore();
    await store.dispatch(authApi.endpoints.login.initiate({ email: 'a', password: 'b' }));
    expect(getToken()).toBe('new-token');
    expect(store.getState().auth).toMatchObject({ status: 'authenticated', user: { role: 'MANAGER' } });
    await store.dispatch(authApi.endpoints.logout.initiate());
    expect(getToken()).toBeNull();
    expect(store.getState().auth.status).toBe('anonymous');
  });

  it('failed login does not sign out a 401 session loop', async () => {
    mockApi({ 'POST /auth/login': { status: 401, body: { message: 'Invalid email or password' } } });
    const store = makeStore();
    const res = await store.dispatch(authApi.endpoints.login.initiate({ email: 'a', password: 'b' }));
    expect(res.error.message).toBe('Invalid email or password');
    expect(store.getState().toasts.visible[0].message).toBe('Invalid email or password');
  });

  it('me restores the session or expires it', async () => {
    setToken('t');
    mockApi({ 'GET /auth/me': users.HR });
    const store = makeStore();
    expect(store.getState().auth.status).toBe('restoring');
    await store.dispatch(authApi.endpoints.me.initiate());
    expect(store.getState().auth).toMatchObject({ status: 'authenticated', user: { role: 'HR' } });

    setToken('t');
    mockApi({ 'GET /auth/me': { status: 401, body: { message: 'expired' } } });
    const store2 = makeStore();
    await store2.dispatch(authApi.endpoints.me.initiate());
    expect(store2.getState().auth.status).toBe('anonymous');
    expect(getToken()).toBeNull();
  });
});
