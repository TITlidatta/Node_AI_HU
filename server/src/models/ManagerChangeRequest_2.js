/**
 * @layer model
 * @module ManagerChangeRequest
 * @spec 2.3 Employee asks to change reporting manager; Admin decides; one pending at a time
 */
const mongoose = require('mongoose');
const { MANAGER_CHANGE_STATUS } = require('../constants/enums_1');

const { ObjectId } = mongoose.Schema.Types;

const schema = new mongoose.Schema(
  {
    employee: { type: ObjectId, ref: 'User', required: true },
    requestedManager: { type: ObjectId, ref: 'User', required: true },
    previousManager: { type: ObjectId, ref: 'User', default: null },
    reason: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: Object.values(MANAGER_CHANGE_STATUS),
      default: MANAGER_CHANGE_STATUS.PENDING,
      index: true,
    },
    decidedBy: { type: ObjectId, ref: 'User', default: null },
    decisionComment: String,
    decidedAt: Date,
  },
  { timestamps: true }
);

// Enforces "only one pending request per employee" at the database level too.
schema.index(
  { employee: 1 },
  { unique: true, partialFilterExpression: { status: MANAGER_CHANGE_STATUS.PENDING } }
);

module.exports = mongoose.model('ManagerChangeRequest', schema);
