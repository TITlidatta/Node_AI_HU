const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const MEMBER_FIELDS = 'name email role';

const membersOf = async (project) => {
  await project.populate({ path: 'members', select: MEMBER_FIELDS });
  return project.members.map((m) => m.toJSON());
};

// GET /api/projects/:id/members
exports.getMembers = asyncHandler(async (req, res) => {
  res.status(200).json({ success: true, data: { members: await membersOf(req.project) } });
});

// POST /api/projects/:id/members (admin)
exports.addMember = asyncHandler(async (req, res) => {
  const { userId } = req.body;

  if (!(await User.exists({ _id: userId }))) throw new AppError('User not found', 404);
  if (req.project.members.some((id) => id.equals(userId))) {
    throw new AppError('User is already a member of this project', 400);
  }

  req.project.members.push(userId);
  await req.project.save();

  res.status(201).json({ success: true, data: { members: await membersOf(req.project) } });
});

// DELETE /api/projects/:id/members/:userId (admin)
exports.removeMember = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  if (!req.project.members.some((id) => id.equals(userId))) {
    throw new AppError('User is not a member of this project', 404);
  }

  req.project.members.pull(userId);
  await req.project.save();

  res.status(204).end();
});
