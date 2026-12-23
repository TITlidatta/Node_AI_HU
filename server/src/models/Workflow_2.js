/**
 * @layer model
 * @module Workflow
 * @spec 2.1 Approval workflow configuration: ordered steps, approver, condition, timeout. Read at runtime.
 */
const mongoose = require('mongoose');
const {
  REQUEST_TYPES,
  APPROVER_TYPES,
  ROLES,
  CONDITION_OPERATORS,
  TIMEOUT_UNITS,
} = require('../constants/enums_1');

const conditionSchema = new mongoose.Schema(
  {
    field: { type: String, required: true },
    operator: { type: String, enum: CONDITION_OPERATORS, required: true },
    value: { type: Number, required: true },
  },
  { _id: false }
);

const stepSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, maxlength: 60 },
    approverType: { type: String, enum: Object.values(APPROVER_TYPES), required: true },
    role: { type: String, enum: [...Object.values(ROLES), null], default: null },
    condition: { type: conditionSchema, default: null },
    timeout: {
      value: { type: Number, required: true, min: 1 },
      unit: { type: String, enum: Object.values(TIMEOUT_UNITS), required: true },
    },
  },
  { _id: true }
);

const workflowSchema = new mongoose.Schema(
  {
    requestType: { type: String, enum: Object.values(REQUEST_TYPES), required: true, unique: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    steps: { type: [stepSchema], default: [] },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, optimisticConcurrency: true }
);

workflowSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id.toString(),
    requestType: this.requestType,
    name: this.name,
    version: this.__v,
    steps: this.steps.map((s) => ({
      id: s._id.toString(),
      name: s.name || '',
      approverType: s.approverType,
      role: s.role,
      condition: s.condition
        ? { field: s.condition.field, operator: s.condition.operator, value: s.condition.value }
        : null,
      timeout: { value: s.timeout.value, unit: s.timeout.unit },
    })),
    updatedAt: this.updatedAt,
  };
};

module.exports = mongoose.model('Workflow', workflowSchema);
