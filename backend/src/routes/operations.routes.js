const express = require('express');
const { z } = require('zod');
const operationsController = require('../controllers/operations.controller');
const { protect, authorize } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { ROLES } = require('../config/roles');
const { objectIdSchema } = require('../validators/common.validator');
const {
  createBedSchema,
  updateBedStatusSchema,
  createAdmissionSchema,
  transferAdmissionSchema,
  dischargeAdmissionSchema,
  createNursingTaskSchema,
  updateNursingTaskSchema,
  createShiftSchema,
  updateShiftStatusSchema,
  createTheatreSchema,
  updateTheatreStatusSchema,
  scheduleSurgerySchema,
} = require('../validators/operations.validator');

const router = express.Router();

const idParam = z.object({ id: objectIdSchema });
const taskParams = z.object({ id: objectIdSchema, taskId: objectIdSchema });

router.use(protect);

// Command Center & Department Head Dashboard Metrics
router.get(
  '/command-center',
  authorize(ROLES.ADMINISTRATOR, ROLES.DEPARTMENT_HEAD),
  operationsController.getCommandCenter
);

// Beds
router.get(
  '/beds',
  authorize(ROLES.NURSE, ROLES.DOCTOR, ROLES.DEPARTMENT_HEAD, ROLES.ADMINISTRATOR),
  operationsController.getBeds
);
router.post(
  '/beds',
  authorize(ROLES.ADMINISTRATOR),
  validate(createBedSchema),
  operationsController.createBed
);
router.patch(
  '/beds/:id/status',
  authorize(ROLES.NURSE, ROLES.ADMINISTRATOR),
  validate(idParam, 'params'),
  validate(updateBedStatusSchema),
  operationsController.updateBedStatus
);

// Admissions, Transfers, Discharges & Nursing Tasks
router.get(
  '/admissions',
  authorize(ROLES.NURSE, ROLES.DOCTOR, ROLES.DEPARTMENT_HEAD, ROLES.ADMINISTRATOR),
  operationsController.getAdmissions
);
router.post(
  '/admissions',
  authorize(ROLES.NURSE, ROLES.DOCTOR, ROLES.ADMINISTRATOR),
  validate(createAdmissionSchema),
  operationsController.admitPatient
);
router.post(
  '/admissions/:id/transfer',
  authorize(ROLES.NURSE, ROLES.DOCTOR, ROLES.ADMINISTRATOR),
  validate(idParam, 'params'),
  validate(transferAdmissionSchema),
  operationsController.transferAdmission
);
router.post(
  '/admissions/:id/discharge',
  authorize(ROLES.DOCTOR, ROLES.ADMINISTRATOR),
  validate(idParam, 'params'),
  validate(dischargeAdmissionSchema),
  operationsController.dischargeAdmission
);
router.post(
  '/admissions/:id/tasks',
  authorize(ROLES.NURSE, ROLES.DOCTOR, ROLES.ADMINISTRATOR),
  validate(idParam, 'params'),
  validate(createNursingTaskSchema),
  operationsController.addNursingTask
);
router.patch(
  '/admissions/:id/tasks/:taskId',
  authorize(ROLES.NURSE, ROLES.DOCTOR, ROLES.ADMINISTRATOR),
  validate(taskParams, 'params'),
  validate(updateNursingTaskSchema),
  operationsController.updateNursingTask
);

// Shifts
router.get(
  '/shifts',
  authorize(ROLES.NURSE, ROLES.DOCTOR, ROLES.DEPARTMENT_HEAD, ROLES.ADMINISTRATOR),
  operationsController.getShifts
);
router.post(
  '/shifts',
  authorize(ROLES.DEPARTMENT_HEAD, ROLES.ADMINISTRATOR),
  validate(createShiftSchema),
  operationsController.createShift
);
router.patch(
  '/shifts/:id/status',
  authorize(ROLES.DEPARTMENT_HEAD, ROLES.ADMINISTRATOR),
  validate(idParam, 'params'),
  validate(updateShiftStatusSchema),
  operationsController.updateShiftStatus
);

// Operation Theatres
router.get(
  '/theatres',
  authorize(ROLES.DOCTOR, ROLES.NURSE, ROLES.DEPARTMENT_HEAD, ROLES.ADMINISTRATOR),
  operationsController.getTheatres
);
router.post(
  '/theatres',
  authorize(ROLES.ADMINISTRATOR),
  validate(createTheatreSchema),
  operationsController.createTheatre
);
router.patch(
  '/theatres/:id/status',
  authorize(ROLES.DOCTOR, ROLES.DEPARTMENT_HEAD, ROLES.ADMINISTRATOR),
  validate(idParam, 'params'),
  validate(updateTheatreStatusSchema),
  operationsController.updateTheatreStatus
);
router.post(
  '/theatres/:id/surgeries',
  authorize(ROLES.DOCTOR, ROLES.DEPARTMENT_HEAD, ROLES.ADMINISTRATOR),
  validate(idParam, 'params'),
  validate(scheduleSurgerySchema),
  operationsController.scheduleSurgery
);

module.exports = router;
