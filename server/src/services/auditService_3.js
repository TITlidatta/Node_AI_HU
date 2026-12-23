/**
 * @layer service
 * @module auditService
 * @spec 3.2 AuditTimeline data · 4.2 AuditExplorer · Annexure: every status change recorded
 */
const AuditLog = require('../models/AuditLog_3');
const mongoose = require('mongoose');
const User = require('../models/User_1');
const { parsePagination, paginate, escapeRegex } = require('../utils/pagination_2');
const { ENTITY_TYPES } = require('../constants/enums_1');

const userRef = (u) => (u ? { id: u._id.toString(), name: u.name, email: u.email, role: u.role } : null);

function toPublic(entry) {
  return {
    id: entry._id.toString(),
    entityType: entry.entityType,
    entityId: entry.entityId.toString(),
    action: entry.action,
    actor: userRef(entry.actor),
    isSystem: !entry.actor,
    onBehalfOf: userRef(entry.onBehalfOf),
    fromStatus: entry.fromStatus || null,
    toStatus: entry.toStatus || null,
    stepIndex: entry.stepIndex ?? null,
    comment: entry.comment || null,
    details: entry.details || null,
    createdAt: entry.createdAt,
  };
}

const POPULATE = [
  { path: 'actor', select: 'name email role' },
  { path: 'onBehalfOf', select: 'name email role' },
];

/** Append an audit record. `actor` null means the system acted. */
async function record(entry) {
  return AuditLog.create({
    ...entry,
    actor: entry.actor?._id || entry.actor || null,
    onBehalfOf: entry.onBehalfOf?._id || entry.onBehalfOf || null,
  });
}

/** Full ordered history of one request (oldest first) */
async function historyFor(entityId, entityType = ENTITY_TYPES.REQUEST) {
  const entries = await AuditLog.find({ entityType, entityId }).sort({ createdAt: 1, _id: 1 }).populate(POPULATE);
  return entries.map(toPublic);
}

/** System-wide audit list with filters (HR/Admin) */
async function list(query) {
  const p = parsePagination(query, { allowedSort: ['createdAt', 'action', 'entityType'] });
  const filter = {};
  if (query.action) filter.action = query.action;
  if (query.entityType) filter.entityType = query.entityType;
  if (query.actorId) filter.actor = query.actorId;
  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) filter.createdAt.$gte = new Date(query.from);
    if (query.to) filter.createdAt.$lte = new Date(new Date(query.to).getTime() + 86399999);
  }
  if (query.requestNumber) {
    const req = await mongoose.model('Request').findOne({ number: query.requestNumber }).select('_id');
    filter.entityType = ENTITY_TYPES.REQUEST;
    filter.entityId = req ? req._id : null;
  }
  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    const actors = await User.find({ $or: [{ name: rx }, { email: rx }] }).distinct('_id');
    filter.$or = [{ comment: rx }, { actor: { $in: actors } }];
  }
  const page = await paginate(AuditLog, filter, p, { populate: POPULATE, map: toPublic });
  return { ...page, items: await withRequestRefs(page.items) };
}

/** Attaches { number, type, dates/amount } to entries about requests, for the explorer's Request and Detail columns */
async function withRequestRefs(items) {
  const ids = items.filter((e) => e.entityType === ENTITY_TYPES.REQUEST).map((e) => e.entityId);
  if (!ids.length) return items;
  const docs = await mongoose.model('Request').find({ _id: { $in: ids } }).select('number type startDate endDate days amount');
  const byId = Object.fromEntries(docs.map((d) => [String(d._id), { id: String(d._id), number: d.number, type: d.type, startDate: d.startDate, endDate: d.endDate, days: d.days, amount: d.amount }]));
  return items.map((e) => (e.entityType === ENTITY_TYPES.REQUEST ? { ...e, request: byId[e.entityId] || null } : e));
}

module.exports = { record, historyFor, list, toPublic };
