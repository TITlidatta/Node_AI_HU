const Project = require('../models/Project');
const Bug = require('../models/Bug');
const Comment = require('../models/Comment');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const MEMBER_FIELDS = 'name email role';
const EMPTY_STATS = { total: 0, open: 0, 'in-progress': 0, resolved: 0, closed: 0 };

/** Bug counts per status for each project id, keyed by project id string. */
const getBugStats = async (projectIds) => {
  const rows = await Bug.aggregate([
    { $match: { project: { $in: projectIds } } },
    { $group: { _id: { project: '$project', status: '$status' }, count: { $sum: 1 } } },
  ]);
  const stats = {};
  rows.forEach(({ _id, count }) => {
    const key = _id.project.toString();
    stats[key] = stats[key] || { ...EMPTY_STATS };
    stats[key][_id.status] = count;
    stats[key].total += count;
  });
  return stats;
};

const withStats = (project, stats) => ({
  ...project.toJSON(),
  stats: stats[project._id.toString()] || { ...EMPTY_STATS },
});

// POST /api/projects (admin)
exports.createProject = asyncHandler(async (req, res) => {
  const { name, description, members = [] } = req.body;

  const memberIds = [...new Set([req.user._id.toString(), ...members])];
  const found = await User.countDocuments({ _id: { $in: memberIds } });
  if (found !== memberIds.length) throw new AppError('One or more member ids do not exist', 400);

  const project = await Project.create({ name, description, createdBy: req.user._id, members: memberIds });
  await project.populate([
    { path: 'members', select: MEMBER_FIELDS },
    { path: 'createdBy', select: MEMBER_FIELDS },
  ]);

  res.status(201).json({ success: true, data: { project: withStats(project, {}) } });
});

// GET /api/projects — admins see every project, others only those they belong to.
exports.getProjects = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : { members: req.user._id };
  const projects = await Project.find(filter).populate('createdBy', 'name').sort({ createdAt: -1 });
  const stats = await getBugStats(projects.map((p) => p._id));

  res.status(200).json({ success: true, data: { projects: projects.map((p) => withStats(p, stats)) } });
});

// GET /api/projects/:id
exports.getProject = asyncHandler(async (req, res) => {
  await req.project.populate([
    { path: 'members', select: MEMBER_FIELDS },
    { path: 'createdBy', select: MEMBER_FIELDS },
  ]);
  const stats = await getBugStats([req.project._id]);

  res.status(200).json({ success: true, data: { project: withStats(req.project, stats) } });
});

// PATCH /api/projects/:id (admin)
exports.updateProject = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  if (name !== undefined) req.project.name = name;
  if (description !== undefined) req.project.description = description;
  await req.project.save();
  await req.project.populate([
    { path: 'members', select: MEMBER_FIELDS },
    { path: 'createdBy', select: MEMBER_FIELDS },
  ]);
  const stats = await getBugStats([req.project._id]);

  res.status(200).json({ success: true, data: { project: withStats(req.project, stats) } });
});

// DELETE /api/projects/:id (admin) — cascades to bugs and their comments.
exports.deleteProject = asyncHandler(async (req, res) => {
  const bugIds = await Bug.find({ project: req.project._id }).distinct('_id');
  await Comment.deleteMany({ bug: { $in: bugIds } });
  await Bug.deleteMany({ project: req.project._id });
  await req.project.deleteOne();

  res.status(204).end();
});
