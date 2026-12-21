const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/users
exports.getUsers = asyncHandler(async (req, res) => {
  const users = await User.find().select('name email role createdAt').sort({ name: 1 });
  res.status(200).json({ success: true, data: { users: users.map((u) => u.toJSON()) } });
});
