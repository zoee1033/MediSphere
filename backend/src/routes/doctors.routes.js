const express = require('express');
const { z } = require('zod');
const doctorsController = require('../controllers/doctors.controller');
const { protect, authorize } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { ROLES } = require('../config/roles');
const { objectIdSchema } = require('../validators/common.validator');
const {
  listDoctorsQuerySchema,
  doctorSlotsQuerySchema,
  updateScheduleSchema,
} = require('../validators/doctors.validator');

const router = express.Router();
const idParamSchema = z.object({ id: objectIdSchema });

router.use(protect);

// Doctor self-schedule endpoints (must be registered before /:id)
router.get(
  '/me/schedule',
  authorize(ROLES.DOCTOR),
  doctorsController.getMySchedule
);
router.put(
  '/me/schedule',
  authorize(ROLES.DOCTOR),
  validate(updateScheduleSchema),
  doctorsController.updateMySchedule
);

router.get(
  '/',
  validate(listDoctorsQuerySchema, 'query'),
  doctorsController.getDoctors
);

router.get(
  '/:id',
  validate(idParamSchema, 'params'),
  doctorsController.getDoctorDetails
);

router.get(
  '/:id/slots',
  validate(idParamSchema, 'params'),
  validate(doctorSlotsQuerySchema, 'query'),
  doctorsController.getDoctorSlots
);

router.put(
  '/:id/schedule',
  authorize(ROLES.ADMINISTRATOR, ROLES.DEPARTMENT_HEAD),
  validate(idParamSchema, 'params'),
  validate(updateScheduleSchema),
  doctorsController.updateScheduleByDoctorId
);

module.exports = router;
