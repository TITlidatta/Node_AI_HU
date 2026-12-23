/**
 * @layer model
 * @module Notification
 * @spec 4.4 Notifications stored and read from the database (bell + unread count) · 2.3 manager-change notices
 */
const mongoose = require('mongoose');
const { NOTIFICATION_TYPES } = require('../constants/enums_1');

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: Object.values(NOTIFICATION_TYPES), required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    link: String,
    read: { type: Boolean, default: false, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

notificationSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id.toString(),
    type: this.type,
    title: this.title,
    message: this.message,
    link: this.link || null,
    read: this.read,
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('Notification', notificationSchema);
