const Bug = require('../models/Bug');
const Tag = require('../models/Tag');
const User = require('../models/User');
const Comment = require('../models/Comment');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const BUG_POPULATE = [
  { path: 'reportedBy', select: 'name email role' },
  { path: 'assignedTo', select: 'name email role' },
  { path: 'tags', select: 'name color' },
];

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const assertTagsExist = async (tags) => {
  if (!tags || tags.length === 0) return;
  const unique = [...new Set(tags)];
  if ((await Tag.countDocuments({ _id: { $in: unique } })) !== unique.length) {
    throw new AppError('One or more tags do not exist', 400);
  }
};

// POST /api/projects/:id/bugs
exports.createBug = asyncHandler(async (req, res) => {
  const { title, description, priority, tags = [] } = req.body;
  await assertTagsExist(tags);

  const bug = await Bug.create({
    title,
    description,
    priority,
    tags: [...new Set(tags)],
    project: req.project._id,
    reportedBy: req.user._id,
  });
  await bug.populate(BUG_POPULATE);

  res.status(201).json({ success: true, data: { bug: bug.toJSON() } });
});

// GET /api/projects/:id/bugs?status=&priority=&assignee=&tag=&search=&page=&limit=
exports.getBugs = asyncHandler(async (req, res) => {
  const { status, priority, assignee, tag, search } = req.query;
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 10;

  const filter = { project: req.project._id };
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (assignee === 'unassigned') filter.assignedTo = null;
  else if (assignee === 'me') filter.assignedTo = req.user._id;
  else if (assignee) filter.assignedTo = assignee;
  if (tag) filter.tags = tag;
  if (search && search.trim()) filter.title = { $regex: escapeRegex(search.trim()), $options: 'i' };

  const [bugs, total] = await Promise.all([
    Bug.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate(BUG_POPULATE),
    Bug.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: {
      bugs: bugs.map((b) => b.toJSON()),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    },
  });
});

// GET /api/projects/:id/bugs/:bugId
exports.getBug = asyncHandler(async (req, res) => {
  await req.bug.populate([...BUG_POPULATE, { path: 'project', select: 'name' }]);
  res.status(200).json({ success: true, data: { bug: req.bug.toJSON() } });
});

// PATCH /api/projects/:id/bugs/:bugId — field permissions are enforced by restrictBugFields.
exports.updateBug = asyncHandler(async (req, res) => {
  const { bug } = req;
  const updates = req.body;

  if (updates.assignedTo) {
    const assignee = await User.findById(updates.assignedTo).select('role');
    if (!assignee) throw new AppError('Assignee not found', 404);
    if (assignee.role !== 'developer') throw new AppError('Bugs can only be assigned to developers', 400);
  }
  if (updates.tags) {
    await assertTagsExist(updates.tags);
    updates.tags = [...new Set(updates.tags)];
  }

  Object.assign(bug, updates);
  await bug.save();
  await bug.populate([...BUG_POPULATE, { path: 'project', select: 'name' }]);

  res.status(200).json({ success: true, data: { bug: bug.toJSON() } });
});

// DELETE /api/projects/:id/bugs/:bugId (admin)
exports.deleteBug = asyncHandler(async (req, res) => {
  await Comment.deleteMany({ bug: req.bug._id });
  await req.bug.deleteOne();
  res.status(204).end();
});
