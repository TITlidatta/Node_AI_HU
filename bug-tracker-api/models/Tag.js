const mongoose = require('mongoose');

const tagSchema = new mongoose.Schema({
  name: { type: String, required: [true, 'Tag name is required'], unique: true, trim: true },
  color: { type: String, default: '#6b7280' },
});

module.exports = mongoose.model('Tag', tagSchema);
