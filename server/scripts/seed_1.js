/**
 * @layer script
 * @module seed
 * @spec Demo Accounts (Test Data to Have Ready)
 *
 * Every account is created through authService.register (the same code the Register page calls),
 * so passwords are hashed the same way; then roles, reporting lines, balances and one workflow per
 * type (as in the design: manager 48 h, HR 24 h when days > 3 / amount > ₹5,000) are set.
 * On an empty database a few demo requests are raised and decided through the real services,
 * so every dashboard has something to show. Safe to re-run.
 */
const env = require('../src/config/env_1');
const { connectDB, disconnectDB } = require('../src/config/db_1');
const authService = require('../src/services/authService_1');
const requestService = require('../src/services/requestService_2');
const delegationService = require('../src/services/delegationService_3');
const User = require('../src/models/User_1');
const Workflow = require('../src/models/Workflow_2');
const Request = require('../src/models/Request_2');
const { isWorkingDay, DAY_MS } = require('../src/utils/dates_2');

const PASSWORD = 'Test@1234';
const ACCOUNTS = [
  { email: 'dev.patel@approveit.test', name: 'Dev Patel', role: 'ADMIN' },
  { email: 'isha.rao@approveit.test', name: 'Isha Rao', role: 'HR' },
  { email: 'priya.nair@approveit.test', name: 'Priya Nair', role: 'MANAGER', manager: 'isha.rao@approveit.test' },
  { email: 'rahul.menon@approveit.test', name: 'Rahul Menon', role: 'MANAGER', manager: 'isha.rao@approveit.test' },
  { email: 'alex.smith@approveit.test', name: 'Alex Smith', role: 'EMPLOYEE', manager: 'priya.nair@approveit.test', leaveBalance: 20 },
  { email: 'jane.wilson@approveit.test', name: 'Jane Wilson', role: 'EMPLOYEE', manager: 'priya.nair@approveit.test', leaveBalance: 20 },
  { email: 'laura.kim@approveit.test', name: 'Laura Kim', role: 'EMPLOYEE', manager: 'priya.nair@approveit.test', leaveBalance: 20 },
  { email: 'tom.reed@approveit.test', name: 'Tom Reed', role: 'EMPLOYEE', manager: 'priya.nair@approveit.test', leaveBalance: 20 },
  { email: 'chris.jones@approveit.test', name: 'Chris Jones', role: 'EMPLOYEE', manager: 'rahul.menon@approveit.test', leaveBalance: 20 },
  { email: 'mei.tan@approveit.test', name: 'Mei Tan', role: 'EMPLOYEE', manager: 'rahul.menon@approveit.test', leaveBalance: 20 },
];

const hours = (value) => ({ value, unit: 'HOURS' });
const step = (approverType, role, timeout, condition = null, name = '') => ({ name, approverType, role, timeout, condition });
const WORKFLOWS = [
  { requestType: 'LEAVE', name: 'Leave approval', steps: [step('REPORTING_MANAGER', null, hours(48)), step('ROLE', 'HR', hours(24), { field: 'days', operator: 'gt', value: 3 })] },
  { requestType: 'WFH', name: 'Work from home approval', steps: [step('REPORTING_MANAGER', null, hours(48))] },
  { requestType: 'EXPENSE', name: 'Expense approval', steps: [step('REPORTING_MANAGER', null, hours(48)), step('ROLE', 'HR', hours(24), { field: 'amount', operator: 'gt', value: 5000 })] },
];

/** YYYY-MM-DD of the n-th working day from today */
function workday(n) {
  let t = Date.now();
  let left = n;
  while (left > 0) {
    t += DAY_MS;
    if (isWorkingDay(new Date(t))) left -= 1;
  }
  return new Date(t).toISOString().slice(0, 10);
}
const daysAgo = (n) => new Date(Date.now() - n * DAY_MS).toISOString().slice(0, 10);

async function demoRequests(byEmail) {
  const u = (e) => byEmail[e];
  const raise = (who, payload) => requestService.raise(u(who), payload);
  const act = (who, ref, action, comment) => requestService.act(u(who), ref, { action, comment });

  const leave = await raise('alex.smith@approveit.test', { type: 'LEAVE', startDate: workday(10), endDate: workday(14), reason: 'Family function in Pune' });
  await act('priya.nair@approveit.test', leave.number, 'APPROVE', 'Approved. Please hand over the release checklist first.');
  await raise('alex.smith@approveit.test', { type: 'EXPENSE', amount: 5400, category: 'ACCOMMODATION', expenseDate: daysAgo(2), reason: 'Hotel · 2 nights, Pune' });
  const wfh = await raise('alex.smith@approveit.test', { type: 'WFH', startDate: workday(3), endDate: workday(3), reason: 'Internet installation at home' });
  await act('priya.nair@approveit.test', wfh.number, 'APPROVE');
  await raise('jane.wilson@approveit.test', { type: 'EXPENSE', amount: 1800, category: 'TRAVEL', expenseDate: daysAgo(1), reason: 'Taxi to client site' });
  await raise('laura.kim@approveit.test', { type: 'WFH', startDate: workday(4), endDate: workday(5), reason: 'Plumber visit at home' });
  const chris = await raise('chris.jones@approveit.test', { type: 'LEAVE', startDate: workday(6), endDate: workday(9), reason: 'Year-end trip' });
  await act('rahul.menon@approveit.test', chris.number, 'SEND_BACK', 'The dates overlap the release. Please adjust the range and resubmit.');
  const tom = await raise('tom.reed@approveit.test', { type: 'EXPENSE', amount: 1250, category: 'MEALS', expenseDate: daysAgo(3), reason: 'Team lunch with client' });
  await act('priya.nair@approveit.test', tom.number, 'REJECT', 'Client lunches go through the client budget.');
  await raise('mei.tan@approveit.test', { type: 'LEAVE', startDate: workday(15), endDate: workday(19), reason: 'Visiting family' });
  await delegationService.create(u('priya.nair@approveit.test'), { delegateId: u('rahul.menon@approveit.test')._id, startDate: workday(20), endDate: workday(24), reason: 'Annual leave' });
}

(async () => {
  await connectDB(env.mongoUri);
  for (const a of ACCOUNTS) {
    if (!(await User.exists({ email: a.email }))) {
      await authService.register({ name: a.name, email: a.email, password: PASSWORD });
      console.log(`registered ${a.email}`);
    }
  }
  for (const a of ACCOUNTS) {
    const manager = a.manager ? await User.findOne({ email: a.manager }) : null;
    await User.updateOne({ email: a.email }, { role: a.role, manager: manager ? manager._id : null, leaveBalance: a.leaveBalance ?? 0 });
  }
  const admin = await User.findOne({ email: 'dev.patel@approveit.test' });
  for (const w of WORKFLOWS) {
    if (!(await Workflow.exists({ requestType: w.requestType }))) {
      await Workflow.create({ ...w, updatedBy: admin._id });
      console.log(`workflow ${w.requestType}`);
    }
  }
  if (!(await Request.exists({}))) {
    const users = await User.find({ email: { $in: ACCOUNTS.map((a) => a.email) } });
    await demoRequests(Object.fromEntries(users.map((x) => [x.email, x])));
    console.log('demo requests raised');
  }
  console.log(`Done. All demo accounts use password ${PASSWORD}`);
  await disconnectDB();
})().catch(async (err) => {
  console.error(err);
  await disconnectDB();
  process.exit(1);
});
