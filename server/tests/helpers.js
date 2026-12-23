/**
 * Test helpers: in-memory MongoDB, user/token factories, a default workflow.
 */
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { hashPassword } = require('../src/utils/password_1');
const createApp = require('../src/app_1');
const User = require('../src/models/User_1');
const Workflow = require('../src/models/Workflow_2');
const authService = require('../src/services/authService_1');
const { isWorkingDay } = require('../src/utils/dates_2');

let mongo;
const app = createApp();
const api = () => request(app);

function useDb() {
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  });
  afterEach(async () => {
    await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
  });
  afterAll(async () => {
    await mongoose.disconnect();
    if (mongo) await mongo.stop();
  });
}

let seq = 0;
let HASH = null;

async function makeUser(overrides = {}) {
  seq += 1;
  if (!HASH) HASH = await hashPassword('Test@1234');
  const user = await User.create({
    name: overrides.name || `User ${seq}`,
    email: overrides.email || `user${seq}@approveit.test`,
    passwordHash: HASH,
    role: overrides.role || 'EMPLOYEE',
    manager: overrides.manager ? overrides.manager._id || overrides.manager : null,
    leaveBalance: overrides.leaveBalance ?? 0,
  });
  const fresh = await User.findById(user._id).select('+tokenVersion');
  return { user, token: authService.signToken(fresh), auth: { Authorization: `Bearer ${authService.signToken(fresh)}` } };
}

/** Org: admin, hr, manager (reports to hr), employee (reports to manager, 20 days) */
async function makeOrg() {
  const admin = await makeUser({ role: 'ADMIN', name: 'Admin' });
  const hr = await makeUser({ role: 'HR', name: 'HR' });
  const manager = await makeUser({ role: 'MANAGER', name: 'Manager', manager: hr.user });
  const employee = await makeUser({ role: 'EMPLOYEE', name: 'Employee', manager: manager.user, leaveBalance: 20 });
  return { admin, hr, manager, employee };
}

const mins = (value) => ({ value, unit: 'MINUTES' });

async function makeWorkflows() {
  return Workflow.create([
    {
      requestType: 'LEAVE',
      name: 'Leave',
      steps: [
        { approverType: 'REPORTING_MANAGER', timeout: mins(1) },
        { approverType: 'ROLE', role: 'HR', timeout: mins(60), condition: { field: 'days', operator: 'gt', value: 3 } },
      ],
    },
    { requestType: 'WFH', name: 'WFH', steps: [{ approverType: 'REPORTING_MANAGER', timeout: mins(60) }] },
    {
      requestType: 'EXPENSE',
      name: 'Expense',
      steps: [
        { approverType: 'REPORTING_MANAGER', timeout: mins(60) },
        { approverType: 'ROLE', role: 'HR', timeout: mins(60), condition: { field: 'amount', operator: 'gt', value: 5000 } },
      ],
    },
  ]);
}

/**
 * YYYY-MM-DD. For n > 0: the n-th *working* day after today, so a range day(a)..day(b) always
 * holds b - a + 1 working days whatever weekday the suite runs on. For n <= 0: calendar days ago.
 */
function day(n) {
  const d = new Date();
  if (n <= 0) {
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  let left = n;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (isWorkingDay(d)) left -= 1;
  }
  return d.toISOString().slice(0, 10);
}

const leave = (start, end, reason = 'Family vacation') => ({ type: 'LEAVE', startDate: day(start), endDate: day(end), reason });

module.exports = { api, useDb, makeUser, makeOrg, makeWorkflows, day, leave, mins };
