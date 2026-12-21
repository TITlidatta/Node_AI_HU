const Profile = require('../models/Profile');
const asyncHandler = require('../utils/asyncHandler');

const USER_FIELDS = 'name email role createdAt';

// GET /api/profile — creates an empty profile on first access.
exports.getProfile = asyncHandler(async (req, res) => {
  const profile = await Profile.findOneAndUpdate(
    { user: req.user._id },
    { $setOnInsert: { user: req.user._id } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).populate('user', USER_FIELDS);

  res.status(200).json({ success: true, data: { profile: profile.toJSON() } });
});

// PATCH /api/profile
exports.updateProfile = asyncHandler(async (req, res) => {
  const updates = {};
  ['bio', 'avatar', 'github'].forEach((field) => {
    if (req.body[field] !== undefined) updates[field] = req.body[field] ?? '';
  });

  const profile = await Profile.findOneAndUpdate(
    { user: req.user._id },
    { $set: updates, $setOnInsert: { user: req.user._id } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  ).populate('user', USER_FIELDS);

  res.status(200).json({ success: true, data: { profile: profile.toJSON() } });
});
