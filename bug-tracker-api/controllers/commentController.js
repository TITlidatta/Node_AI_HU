const Comment = require('../models/Comment');
const asyncHandler = require('../utils/asyncHandler');

const AUTHOR_FIELDS = 'name email role';

// GET /api/bugs/:bugId/comments
exports.getComments = asyncHandler(async (req, res) => {
  const comments = await Comment.find({ bug: req.bug._id })
    .sort({ createdAt: 1 })
    .populate('author', AUTHOR_FIELDS);
  res.status(200).json({ success: true, data: { comments: comments.map((c) => c.toJSON()) } });
});

// POST /api/bugs/:bugId/comments
exports.addComment = asyncHandler(async (req, res) => {
  const comment = await Comment.create({ content: req.body.content, bug: req.bug._id, author: req.user._id });
  await comment.populate('author', AUTHOR_FIELDS);
  res.status(201).json({ success: true, data: { comment: comment.toJSON() } });
});

// DELETE /api/bugs/:bugId/comments/:commentId — owner or admin (enforced by ownerOrAdmin).
exports.deleteComment = asyncHandler(async (req, res) => {
  await req.comment.deleteOne();
  res.status(204).end();
});
