const express = require('express');
const { z } = require('zod');
const appointmentsController = require('../controllers/appointments.controller');
const { protect, authorize } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { ROLES } = require('../config/roles');
const { objectIdSchema } = require('../validators/common.validator');
const {
  createAppointmentSchema,
  listAppointmentsQuerySchema,
  rescheduleAppointmentSchema,
  cancelAppointmentSchema,
  updateAppointmentStatusSchema,
  searchPatientsQuerySchema,
} = require('../validators/appointments.validator');

const router = express.Router();
const idParamSchema = z.object({ id: objectIdSchema });

router.use(protect);

router.get(
  '/patients/search',
  authorize(ROLES.RECEPTIONIST, ROLES.ADMINISTRATOR),
  validate(searchPatientsQuerySchema, 'query'),
  appointmentsController.searchPatients
);

router.get(
  '/',
  authorize(
    ROLES.PATIENT,
    ROLES.DOCTOR,
    ROLES.RECEPTIONIST,
    ROLES.DEPARTMENT_HEAD,
    ROLES.ADMINISTRATOR
  ),
  validate(listAppointmentsQuerySchema, 'query'),
  appointmentsController.getAppointments
);

router.post(
  '/',
  authorize(ROLES.PATIENT, ROLES.RECEPTIONIST, ROLES.ADMINISTRATOR),
  validate(createAppointmentSchema),
  appointmentsController.createAppointment
);

router.post(
  '/:id/qr',
  authorize(ROLES.PATIENT, ROLES.RECEPTIONIST, ROLES.ADMINISTRATOR),
  validate(idParamSchema, 'params'),
  appointmentsController.issueAppointmentQr
);

router.patch(
  '/:id/reschedule',
  authorize(ROLES.PATIENT, ROLES.RECEPTIONIST, ROLES.ADMINISTRATOR),
  validate(idParamSchema, 'params'),
  validate(rescheduleAppointmentSchema),
  appointmentsController.rescheduleAppointment
);

router.patch(
  '/:id/cancel',
  authorize(
    ROLES.PATIENT,
    ROLES.DOCTOR,
    ROLES.RECEPTIONIST,
    ROLES.ADMINISTRATOR
  ),
  validate(idParamSchema, 'params'),
  validate(cancelAppointmentSchema),
  appointmentsController.cancelAppointment
);

router.patch(
  '/:id/status',
  authorize(ROLES.DOCTOR, ROLES.RECEPTIONIST, ROLES.ADMINISTRATOR),
  validate(idParamSchema, 'params'),
  validate(updateAppointmentStatusSchema),
  appointmentsController.updateAppointmentStatus
);

module.exports = router;
