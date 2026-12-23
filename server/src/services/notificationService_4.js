/**
 * @layer service
 * @module notificationService
 * @spec 4.4 NotificationBell data (stored in DB, unread count, mark as read) · 2.3 / 3.x decision notices
 */
const Notification = require('../models/Notification_4');
const AppError = require('../utils/AppError_1');
const { parsePagination, paginate } = require('../utils/pagination_2');

/** @param {string|import('mongoose').Types.ObjectId} userId */
async function notify(userId, { type, title, message, link }) {
  if (!userId) return null;
  return Notification.create({ user: userId, type, title, message, link });
}

async function notifyMany(userIds, payload) {
  const unique = [...new Set(userIds.filter(Boolean).map(String))];
  return Promise.all(unique.map((id) => notify(id, payload)));
}

async function list(user, query) {
  const p = parsePagination(query, { allowedSort: ['createdAt'] });
  const filter = { user: user._id };
  if (query.unread === true || query.unread === 'true') filter.read = false;
  const [page, unreadCount] = await Promise.all([
    paginate(Notification, filter, p, { map: (n) => n.toPublic() }),
    Notification.countDocuments({ user: user._id, read: false }),
  ]);
  return { ...page, unreadCount };
}

async function markRead(user, id) {
  const n = await Notification.findOneAndUpdate({ _id: id, user: user._id }, { read: true }, { new: true });
  if (!n) throw AppError.notFound('Notification not found');
  return n.toPublic();
}

async function markAllRead(user) {
  const res = await Notification.updateMany({ user: user._id, read: false }, { read: true });
  return { updated: res.modifiedCount };
}

module.exports = { notify, notifyMany, list, markRead, markAllRead };
