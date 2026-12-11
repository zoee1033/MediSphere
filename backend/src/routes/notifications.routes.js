const express = require('express');
const { z } = require('zod');
const notificationsController = require('../controllers/notifications.controller');
const { protect } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { objectIdSchema } = require('../validators/common.validator');

const router = express.Router();
const idParamSchema = z.object({ id: objectIdSchema });

router.use(protect);

router.get('/', notificationsController.getMyNotifications);
router.patch('/read-all', notificationsController.markAllAsRead);
router.patch(
  '/:id/read',
  validate(idParamSchema, 'params'),
  notificationsController.markAsRead
);

module.exports = router;
