const Project = require('../models/Project');
const Bug = require('../models/Bug');
const Comment = require('../models/Comment');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const isMemberOf = (project, user) =>
  user.role === 'admin' || project.members.some((memberId) => memberId.equals(user._id));

/** Loads :id into req.project (404 if missing). */
const loadProject = asyncHandler(async (req, res, next) => {
  const project = await Project.findById(req.params.id);
  if (!project) throw new AppError('Project not found', 404);
  req.project = project;
  next();
});

/** Admins see every project; everyone else must be a member. */
const requireProjectMember = (req, res, next) => {
  if (!isMemberOf(req.project, req.user)) {
    return next(new AppError('Forbidden: you are not a member of this project', 403));
  }
  next();
};

/** Loads :bugId scoped to req.project into req.bug. */
const loadBug = asyncHandler(async (req, res, next) => {
  const bug = await Bug.findOne({ _id: req.params.bugId, project: req.project._id });
  if (!bug) throw new AppError('Bug not found', 404);
  req.bug = bug;
  next();
});

/** For /api/bugs/:bugId/... routes: loads the bug and its project, then checks membership. */
const loadBugWithAccess = asyncHandler(async (req, res, next) => {
  const bug = await Bug.findById(req.params.bugId);
  if (!bug) throw new AppError('Bug not found', 404);
  const project = await Project.findById(bug.project);
  if (!project) throw new AppError('Project not found', 404);
  if (!isMemberOf(project, req.user)) {
    throw new AppError('Forbidden: you are not a member of this project', 403);
  }
  req.bug = bug;
  req.project = project;
  next();
});

/** Loads :commentId scoped to req.bug into req.comment. */
const loadComment = asyncHandler(async (req, res, next) => {
  const comment = await Comment.findOne({ _id: req.params.commentId, bug: req.bug._id });
  if (!comment) throw new AppError('Comment not found', 404);
  req.comment = comment;
  next();
});

module.exports = { loadProject, requireProjectMember, loadBug, loadBugWithAccess, loadComment };
