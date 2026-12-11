const Notification = require('../models/Notification.model');
const ApiError = require('../utils/ApiError');
const { safeEmitToRoom } = require('../socket');

async function createNotification({
  recipientUserId,
  type,
  title,
  message,
  relatedResourceType = null,
  relatedResourceId = null,
}) {
  if (!recipientUserId) return null;

  try {
    const resourceIdStr = relatedResourceId ? String(relatedResourceId) : null;
    const dedupeSince = new Date(Date.now() - 30 * 1000);
    const existing = await Notification.findOne({
      recipient: recipientUserId,
      type,
      title,
      relatedResourceType,
      relatedResourceId: resourceIdStr,
      createdAt: { $gte: dedupeSince },
    }).lean();

    if (existing) {
      return existing;
    }

    const notification = await Notification.create({
      recipient: recipientUserId,
      type,
      title,
      message,
      relatedResourceType,
      relatedResourceId: resourceIdStr,
    });

    const plain = notification.toJSON();
    safeEmitToRoom(`user:${recipientUserId}`, 'notification:new', plain);
    return plain;
  } catch (err) {
    console.error('[Notification] Failed to create notification:', err.message);
    return null;
  }
}

async function listUserNotifications(
  userId,
  { page = 1, limit = 20, unreadOnly = false } = {}
) {
  const filter = { recipient: userId };
  if (unreadOnly) filter.isRead = false;

  const skip = (page - 1) * limit;
  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipient: userId, isRead: false }),
  ]);

  return {
    items,
    unreadCount,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

async function markNotificationRead(notificationId, userId) {
  const notification = await Notification.findOneAndUpdate(
    { _id: notificationId, recipient: userId },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true }
  ).lean();

  if (!notification) {
    throw new ApiError(404, 'Notification not found');
  }
  return notification;
}

async function markAllNotificationsRead(userId) {
  const result = await Notification.updateMany(
    { recipient: userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return { modifiedCount: result.modifiedCount || 0 };
}

module.exports = {
  createNotification,
  listUserNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
