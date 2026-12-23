/**
 * @layer model
 * @module Delegation
 * @spec 3.3 Delegation of approval authority for a date range (inclusive)
 */
const mongoose = require('mongoose');

const { ObjectId } = mongoose.Schema.Types;

const delegationSchema = new mongoose.Schema(
  {
    delegator: { type: ObjectId, ref: 'User', required: true, index: true },
    delegate: { type: ObjectId, ref: 'User', required: true, index: true },
    startDate: { type: Date, required: true },
    /** stored as end-of-day so the window is inclusive */
    endDate: { type: Date, required: true },
    reason: { type: String, trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Delegation', delegationSchema);
