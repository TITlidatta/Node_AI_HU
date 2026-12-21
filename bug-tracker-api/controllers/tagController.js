const Tag = require('../models/Tag');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/tags
exports.getTags = asyncHandler(async (req, res) => {
  const tags = await Tag.find().sort({ name: 1 });
  res.status(200).json({ success: true, data: { tags: tags.map((t) => t.toJSON()) } });
});

// POST /api/tags (admin)
exports.createTag = asyncHandler(async (req, res) => {
  const { name, color } = req.body;
  const tag = await Tag.create({ name, color });
  res.status(201).json({ success: true, data: { tag: tag.toJSON() } });
});
