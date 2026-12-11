const express = require('express');
const { z } = require('zod');
const clinicalController = require('../controllers/clinical.controller');
const { protect, authorize } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { ROLES } = require('../config/roles');
const { objectIdSchema } = require('../validators/common.validator');
const {
  createConsultationSchema,
  createPrescriptionSchema,
  orderLabReportSchema,
  updateLabResultsSchema,
  reviewLabReportSchema,
  updateBillingStatusSchema,
} = require('../validators/clinical.validator');

const router = express.Router();

const patientIdParam = z.object({ patientId: objectIdSchema });
const idParam = z.object({ id: objectIdSchema });
const consultationIdParam = z.object({ consultationId: objectIdSchema });

router.use(protect);

// Authorized patient list & longitudinal history
router.get(
  '/patients',
  authorize(ROLES.DOCTOR),
  clinicalController.getAuthorizedPatients
);
router.get(
  '/patients/:patientId/history',
  authorize(ROLES.PATIENT, ROLES.DOCTOR, ROLES.ADMINISTRATOR),
  validate(patientIdParam, 'params'),
  clinicalController.getPatientHistory
);

// Consultations
router.get(
  '/consultations',
  authorize(ROLES.PATIENT, ROLES.DOCTOR, ROLES.ADMINISTRATOR),
  clinicalController.getConsultations
);
router.post(
  '/consultations',
  authorize(ROLES.DOCTOR),
  validate(createConsultationSchema),
  clinicalController.createConsultation
);

// Prescriptions
router.get(
  '/prescriptions',
  authorize(ROLES.PATIENT, ROLES.DOCTOR, ROLES.ADMINISTRATOR),
  clinicalController.getPrescriptions
);
router.post(
  '/prescriptions',
  authorize(ROLES.DOCTOR),
  validate(createPrescriptionSchema),
  clinicalController.createPrescription
);

// Lab Reports
router.get(
  '/labs',
  authorize(ROLES.PATIENT, ROLES.DOCTOR, ROLES.ADMINISTRATOR),
  clinicalController.getLabReports
);
router.post(
  '/labs',
  authorize(ROLES.DOCTOR),
  validate(orderLabReportSchema),
  clinicalController.orderLabReport
);
router.patch(
  '/labs/:id/results',
  authorize(ROLES.DOCTOR, ROLES.ADMINISTRATOR),
  validate(idParam, 'params'),
  validate(updateLabResultsSchema),
  clinicalController.updateLabResults
);
router.patch(
  '/labs/:id/review',
  authorize(ROLES.DOCTOR),
  validate(idParam, 'params'),
  validate(reviewLabReportSchema),
  clinicalController.reviewLabReport
);

// Billing
router.get(
  '/billing',
  authorize(ROLES.PATIENT, ROLES.RECEPTIONIST, ROLES.ADMINISTRATOR),
  clinicalController.getBilling
);
router.patch(
  '/billing/:consultationId',
  authorize(ROLES.RECEPTIONIST, ROLES.ADMINISTRATOR),
  validate(consultationIdParam, 'params'),
  validate(updateBillingStatusSchema),
  clinicalController.patchBillingStatus
);

module.exports = router;
