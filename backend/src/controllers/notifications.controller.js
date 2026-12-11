const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const notificationsService = require('../services/notifications.service');

const getMyNotifications = asyncHandler(async (req, res) => {
  const page = Number(req.query.page) || 1;
  const limit = Math.min(50, Number(req.query.limit) || 20);
  const unreadOnly = req.query.unreadOnly === 'true';

  const result = await notificationsService.listUserNotifications(
    req.user._id,
    { page, limit, unreadOnly }
  );

  return ApiResponse.ok(
    res,
    { items: result.items, unreadCount: result.unreadCount },
    'Notifications retrieved',
    result.meta
  );
});

const markAsRead = asyncHandler(async (req, res) => {
  const item = await notificationsService.markNotificationRead(
    req.params.id,
    req.user._id
  );
  return ApiResponse.ok(res, item, 'Notification marked as read');
});

const markAllAsRead = asyncHandler(async (req, res) => {
  const result = await notificationsService.markAllNotificationsRead(
    req.user._id
  );
  return ApiResponse.ok(res, result, 'All notifications marked as read');
});

module.exports = {
  getMyNotifications,
  markAsRead,
  markAllAsRead,
};
