const { api, useDb, makeUser } = require('./helpers');
const User = require('../src/models/User_1');

useDb();

describe('1.3 Registration, login, logout', () => {
  const body = { name: 'New Person', email: 'new@approveit.test', password: 'Test@1234' };

  it('registers an EMPLOYEE with no manager and ignores role/manager in the body', async () => {
    const boss = await makeUser({ role: 'MANAGER' });
    const res = await api().post('/api/v1/auth/register').send({ ...body, role: 'ADMIN', managerId: boss.user.id, manager: boss.user.id });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ role: 'EMPLOYEE', manager: null, leaveBalance: 0, email: 'new@approveit.test' });
    const stored = await User.findOne({ email: body.email }).select('+passwordHash');
    expect(stored.passwordHash).not.toBe('Test@1234');
    expect(stored.passwordHash).toMatch(/^scrypt\$/);
  });

  it('validates registration fields with per-field errors', async () => {
    const res = await api().post('/api/v1/auth/register').send({ name: 'A', email: 'nope', password: 'weak' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(Object.keys(res.body.fieldErrors).sort()).toEqual(['email', 'name', 'password']);
  });

  it('rejects duplicate email with 409 and reports availability', async () => {
    await api().post('/api/v1/auth/register').send(body);
    const dup = await api().post('/api/v1/auth/register').send(body);
    expect(dup.status).toBe(409);
    expect(dup.body.fieldErrors.email).toBeDefined();
    const check = await api().get('/api/v1/auth/email-available').query({ email: body.email });
    expect(check.body.available).toBe(false);
    const free = await api().get('/api/v1/auth/email-available').query({ email: 'other@approveit.test' });
    expect(free.body.available).toBe(true);
  });

  it('logs in, returns the current user, and logout revokes the token', async () => {
    await api().post('/api/v1/auth/register').send(body);
    const bad = await api().post('/api/v1/auth/login').send({ email: body.email, password: 'Wrong@1234' });
    expect(bad.status).toBe(401);

    const login = await api().post('/api/v1/auth/login').send({ email: body.email, password: body.password });
    expect(login.status).toBe(200);
    const auth = { Authorization: `Bearer ${login.body.token}` };
    const me = await api().get('/api/v1/auth/me').set(auth);
    expect(me.body.email).toBe(body.email);

    expect((await api().post('/api/v1/auth/logout').set(auth)).status).toBe(204);
    const after = await api().get('/api/v1/auth/me').set(auth);
    expect(after.status).toBe(401);
  });
});

describe('1.2 JWT middleware & error structure', () => {
  it('returns 401 with the standard error shape when no token is sent', async () => {
    const res = await api().get('/api/v1/auth/me');
    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ status: 401, code: 'UNAUTHENTICATED', path: '/api/v1/auth/me' });
    expect(res.body.message).toBeTruthy();
  });

  it('returns 401 for a garbage token and 404 for unknown routes', async () => {
    expect((await api().get('/api/v1/auth/me').set('Authorization', 'Bearer abc')).status).toBe(401);
    const { auth } = await makeUser();
    const nf = await api().get('/api/v1/nope').set(auth);
    expect(nf.status).toBe(404);
    expect(nf.body.code).toBe('NOT_FOUND');
  });

  it('rejects malformed JSON and invalid ids with 400', async () => {
    const { auth } = await makeUser();
    const bad = await api().post('/api/v1/auth/login').set('Content-Type', 'application/json').send('{bad');
    expect(bad.status).toBe(400);
    expect((await api().get('/api/v1/requests/abc').set(auth)).status).toBe(400);
  });
});

describe('1.1 Health', () => {
  it('reports server and database UP', async () => {
    const res = await api().get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'UP', database: 'UP' });
  });
});

describe('1.4 Role-based access', () => {
  it('returns 403 when an Employee calls an Admin API', async () => {
    const { auth } = await makeUser({ role: 'EMPLOYEE' });
    const res = await api().get('/api/v1/workflows').set(auth);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });
});
