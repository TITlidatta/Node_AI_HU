/**
 * Demo data loader: `npm run seed`
 * WARNING: wipes the users, profiles, projects, bugs, tags and comments collections first.
 * Every seeded account uses the password "password123".
 */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Profile = require('./models/Profile');
const Project = require('./models/Project');
const Bug = require('./models/Bug');
const Tag = require('./models/Tag');
const Comment = require('./models/Comment');

const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

const seed = async () => {
  await connectDB();
  await Promise.all([User, Profile, Project, Bug, Tag, Comment].map((M) => M.deleteMany({})));

  const password = 'password123';
  const [admin, sarah, james, john, priya] = await User.create([
    { name: 'Ada Admin', email: 'admin@example.com', password, role: 'admin' },
    { name: 'Sarah K.', email: 'sarah@example.com', password, role: 'developer' },
    { name: 'James T.', email: 'james@example.com', password, role: 'developer' },
    { name: 'John Doe', email: 'john@example.com', password, role: 'reporter' },
    { name: 'Priya R.', email: 'priya@example.com', password, role: 'reporter' },
  ]);
  await Profile.create([
    { user: admin._id, bio: 'Keeps the lights on.' },
    { user: sarah._id, bio: 'Frontend engineer. Fixes CSS for fun.', github: 'https://github.com/sarah' },
    { user: james._id, bio: 'Backend & infra.' },
    { user: john._id, bio: 'Full-stack developer from Mumbai.', github: 'https://github.com/johndoe' },
    { user: priya._id },
  ]);

  const [billing, ui, auth, perf, mobile] = await Tag.create([
    { name: 'billing', color: '#f59e0b' },
    { name: 'ui', color: '#3b82f6' },
    { name: 'auth', color: '#8b5cf6' },
    { name: 'performance', color: '#ef4444' },
    { name: 'mobile', color: '#10b981' },
  ]);

  const [shop, authSvc, mobileApi] = await Project.create([
    {
      name: 'E-Commerce App',
      description: 'Online store frontend rebuild',
      createdBy: admin._id,
      members: [admin._id, sarah._id, james._id, john._id],
    },
    {
      name: 'Auth Service',
      description: 'JWT authentication microservice',
      createdBy: admin._id,
      members: [admin._id, james._id, john._id],
    },
    {
      name: 'Mobile API',
      description: 'REST backend for mobile app',
      createdBy: admin._id,
      members: [admin._id, sarah._id, priya._id],
    },
  ]);

  const statuses = ['open', 'in-progress', 'resolved', 'closed'];
  const priorities = ['low', 'medium', 'high', 'critical'];
  const shopTitles = [
    'Cart total miscalculation on checkout',
    'Product images not loading on mobile',
    'Discount code accepts expired values',
    'Search results ignore category filter',
    'Wishlist button unresponsive on Safari',
    'Order confirmation email sent twice',
    'Price shows NaN for bundled items',
    'Checkout button hidden behind cookie banner',
    'Pagination resets after adding to cart',
    'Address autocomplete picks wrong city',
    'Out-of-stock items can still be ordered',
    'Reviews section loads slowly',
  ];

  const bugDocs = shopTitles.map((title, i) => ({
    title,
    description: `Steps to reproduce for "${title}". Observed on build #${120 + i}.`,
    status: i === 0 ? 'open' : statuses[i % 4],
    priority: i === 0 ? 'critical' : priorities[(i + 1) % 4],
    project: shop._id,
    reportedBy: [john._id, admin._id, sarah._id][i % 3],
    assignedTo: i % 3 === 2 ? null : [sarah._id, james._id][i % 2],
    tags: [[billing, ui], [mobile, ui], [billing], [perf], [ui]][i % 5].map((t) => t._id),
    createdAt: daysAgo(i * 2 + 1),
    updatedAt: daysAgo(i),
  }));
  bugDocs[0].description =
    'When a user applies a 10% discount code and then changes the item quantity, the discount is not recalculated. The original amount persists, resulting in an incorrect order total at checkout.';

  ['Refresh token not rotated', 'Login rate limit not enforced', 'Password reset link never expires'].forEach(
    (title, i) =>
      bugDocs.push({
        title,
        description: 'Security issue found during review.',
        status: statuses[i],
        priority: priorities[3 - i],
        project: authSvc._id,
        reportedBy: john._id,
        assignedTo: james._id,
        tags: [auth._id],
        createdAt: daysAgo(i + 3),
        updatedAt: daysAgo(i + 1),
      })
  );
  ['Push notifications delayed', 'Offline sync drops edits'].forEach((title, i) =>
    bugDocs.push({
      title,
      description: 'Reported by beta testers.',
      status: 'resolved',
      priority: 'medium',
      project: mobileApi._id,
      reportedBy: priya._id,
      assignedTo: sarah._id,
      tags: [mobile._id],
      createdAt: daysAgo(i + 10),
      updatedAt: daysAgo(i + 5),
    })
  );

  // insertMany keeps the explicit createdAt/updatedAt values above.
  const bugs = await Bug.insertMany(bugDocs, { timestamps: false });

  await Comment.create([
    {
      content:
        'I can reproduce this. The issue is in the discount calculation — it runs only once on code apply, not on quantity change.',
      bug: bugs[0]._id,
      author: sarah._id,
    },
    {
      content: "Thanks Sarah. I'll add a watcher on the quantity field to trigger recalculation.",
      bug: bugs[0]._id,
      author: john._id,
    },
  ]);

  console.log(`Seeded ${bugs.length} bugs across 3 projects.`);
  console.log('Log in with admin@example.com, sarah@example.com (developer) or john@example.com (reporter).');
  console.log('Password for all accounts: password123');
};

seed()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
