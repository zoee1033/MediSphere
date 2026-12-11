const express = require('express');
const { z } = require('zod');
const queueController = require('../controllers/queue.controller');
const { protect, authorize } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { ROLES } = require('../config/roles');
const { objectIdSchema } = require('../validators/common.validator');
const {
  checkInSchema,
  walkInSchema,
  updateQueueStatusSchema,
  queueQuerySchema,
  validateQrSchema,
  qrCheckInSchema,
  registerEmergencySchema,
  updateEmergencyStatusSchema,
} = require('../validators/queue.validator');

const router = express.Router();

const appointmentIdParam = z.object({ appointmentId: objectIdSchema });
const tokenIdParam = z.object({ tokenId: objectIdSchema });
const idParam = z.object({ id: objectIdSchema });

router.use(protect);

router.get(
  '/',
  authorize(
    ROLES.PATIENT,
    ROLES.DOCTOR,
    ROLES.NURSE,
    ROLES.RECEPTIONIST,
    ROLES.DEPARTMENT_HEAD,
    ROLES.ADMINISTRATOR
  ),
  validate(queueQuerySchema, 'query'),
  queueController.getQueue
);

router.post(
  '/qr/validate',
  authorize(ROLES.RECEPTIONIST, ROLES.ADMINISTRATOR),
  validate(validateQrSchema),
  queueController.validateQrToken
);

router.post(
  '/qr/check-in',
  authorize(ROLES.RECEPTIONIST, ROLES.ADMINISTRATOR),
  validate(qrCheckInSchema),
  queueController.confirmQrCheckIn
);

router.get(
  '/emergency',
  authorize(
    ROLES.RECEPTIONIST,
    ROLES.NURSE,
    ROLES.DOCTOR,
    ROLES.DEPARTMENT_HEAD,
    ROLES.ADMINISTRATOR
  ),
  queueController.listEmergency
);

router.post(
  '/emergency',
  authorize(ROLES.RECEPTIONIST, ROLES.NURSE, ROLES.ADMINISTRATOR),
  validate(registerEmergencySchema),
  queueController.registerEmergency
);

router.patch(
  '/emergency/:id/status',
  authorize(ROLES.DOCTOR, ROLES.NURSE, ROLES.RECEPTIONIST, ROLES.ADMINISTRATOR),
  validate(idParam, 'params'),
  validate(updateEmergencyStatusSchema),
  queueController.updateEmergencyStatus
);

router.post(
  '/walk-ins',
  authorize(ROLES.RECEPTIONIST, ROLES.ADMINISTRATOR),
  validate(walkInSchema),
  queueController.registerWalkIn
);

router.post(
  '/check-in/:appointmentId',
  authorize(ROLES.RECEPTIONIST, ROLES.ADMINISTRATOR),
  validate(appointmentIdParam, 'params'),
  validate(checkInSchema),
  queueController.checkIn
);

router.patch(
  '/:tokenId/status',
  authorize(ROLES.DOCTOR, ROLES.RECEPTIONIST, ROLES.ADMINISTRATOR),
  validate(tokenIdParam, 'params'),
  validate(updateQueueStatusSchema),
  queueController.updateTokenStatus
);

module.exports = router;
