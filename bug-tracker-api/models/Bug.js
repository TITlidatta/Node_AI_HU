const mongoose = require('mongoose');
const { STATUSES, PRIORITIES } = require('./constants');

const { ObjectId } = mongoose.Schema.Types;

const bugSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true },
    description: { type: String, default: '', trim: true },
    status: { type: String, enum: STATUSES, default: 'open', required: true },
    priority: { type: String, enum: PRIORITIES, default: 'medium', required: true },
    project: { type: ObjectId, ref: 'Project', required: true },
    reportedBy: { type: ObjectId, ref: 'User', required: true },
    assignedTo: { type: ObjectId, ref: 'User', default: null },
    tags: [{ type: ObjectId, ref: 'Tag' }],
  },
  // updatedAt powers the "Updated" timestamp on the bug detail page.
  { timestamps: true }
);

bugSchema.index({ project: 1, createdAt: -1 });
bugSchema.index({ project: 1, status: 1, priority: 1 });

module.exports = mongoose.model('Bug', bugSchema);
