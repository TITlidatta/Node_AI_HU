/**
 * @layer model
 * @module Request
 * @spec 2.2 Raising requests · 3.1 Lifecycle (status, current step) · 3.3 escalation bookkeeping
 *
 * Design: the workflow steps that apply are snapshotted into `steps` when the request is raised
 * (or resubmitted), so later workflow edits never change a request in flight.
 * `currentApprover` + `stepDeadline` are denormalised for fast inbox and escalation queries.
 * `version` is an optimistic-concurrency counter: every transition must match it (409 otherwise).
 */
const mongoose = require('mongoose');
const { REQUEST_TYPES, REQUEST_STATUS, APPROVER_TYPES, EXPENSE_CATEGORIES } = require('../constants/enums_1');
const counter = require('./Counter_2');

const { ObjectId } = mongoose.Schema.Types;

const requestStepSchema = new mongoose.Schema(
  {
    name: String,
    approverType: { type: String, enum: Object.values(APPROVER_TYPES) },
    role: String,
    condition: { type: mongoose.Schema.Types.Mixed, default: null },
    timeoutMinutes: Number,
    assignee: { type: ObjectId, ref: 'User', default: null },
    originalAssignee: { type: ObjectId, ref: 'User', default: null },
    status: { type: String, enum: ['WAITING', 'IN_PROGRESS', 'APPROVED'], default: 'WAITING' },
    enteredAt: Date,
    escalated: { type: Boolean, default: false },
    escalatedAt: Date,
    decidedBy: { type: ObjectId, ref: 'User', default: null },
    onBehalfOf: { type: ObjectId, ref: 'User', default: null },
    decidedAt: Date,
  },
  { _id: false }
);

const requestSchema = new mongoose.Schema(
  {
    /** Short public number (#2041), assigned once on creation */
    number: { type: Number, unique: true, sparse: true },
    owner: { type: ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: Object.values(REQUEST_TYPES), required: true, index: true },
    status: { type: String, enum: Object.values(REQUEST_STATUS), required: true, index: true },
    // Leave / WFH
    startDate: Date,
    endDate: Date,
    days: Number,
    // Expense
    amount: Number,
    category: { type: String, enum: [...EXPENSE_CATEGORIES, null], default: null },
    expenseDate: Date,
    // Common
    reason: { type: String, trim: true },
    // Workflow state
    workflow: { type: ObjectId, ref: 'Workflow' },
    steps: { type: [requestStepSchema], default: [] },
    currentStepIndex: { type: Number, default: 0 },
    currentApprover: { type: ObjectId, ref: 'User', default: null, index: true },
    stepDeadline: { type: Date, default: null, index: true },
    lastComment: String,
    version: { type: Number, default: 0 },
  },
  { timestamps: true }
);

requestSchema.index({ owner: 1, type: 1, status: 1, startDate: 1, endDate: 1 });

requestSchema.pre('save', async function assignNumber() {
  if (this.isNew && !this.number) this.number = await counter.next('request');
});

module.exports = mongoose.model('Request', requestSchema);
