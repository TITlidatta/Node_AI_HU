/**
 * @layer model
 * @module AuditLog
 * @spec 3.2 Audit timeline (who, what, when, comment, on whose behalf) · 4.2 Audit explorer
 * Append-only: entries are never updated or deleted.
 */
const mongoose = require('mongoose');
const { ACTIONS, ENTITY_TYPES } = require('../constants/enums_1');

const { ObjectId } = mongoose.Schema.Types;

const auditLogSchema = new mongoose.Schema(
  {
    entityType: { type: String, enum: Object.values(ENTITY_TYPES), required: true, index: true },
    entityId: { type: ObjectId, required: true, index: true },
    action: { type: String, enum: Object.values(ACTIONS), required: true, index: true },
    /** null = performed by the system (e.g. escalation scheduler) */
    actor: { type: ObjectId, ref: 'User', default: null, index: true },
    onBehalfOf: { type: ObjectId, ref: 'User', default: null },
    fromStatus: String,
    toStatus: String,
    stepIndex: Number,
    comment: String,
    details: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
