const mongoose = require('mongoose');

const profileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    bio: { type: String, default: '', maxlength: [300, 'Bio cannot exceed 300 characters'] },
    avatar: { type: String, default: '' },
    github: { type: String, default: '' },
  },
  { timestamps: { createdAt: false, updatedAt: true } }
);

module.exports = mongoose.model('Profile', profileSchema);
