const express = require('express');
const { z } = require('zod');
const controller = require('../controllers/departmentStaff.controller');
const { protect, authorize } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { ROLES } = require('../config/roles');
const { objectIdSchema } = require('../validators/common.validator');
const {
  onboardDoctorSchema,
  onboardNurseSchema,
  listDepartmentStaffQuerySchema,
  updateDepartmentStaffSchema,
  updateStaffStatusSchema,
} = require('../validators/departmentStaff.validator');

const router = express.Router();
const userIdParamSchema = z.object({ userId: objectIdSchema });

router.use(protect);
router.use(authorize(ROLES.DEPARTMENT_HEAD, ROLES.ADMINISTRATOR));

router.get(
  '/overview',
  validate(listDepartmentStaffQuerySchema, 'query'),
  controller.getOverview
);

router.get(
  '/',
  validate(listDepartmentStaffQuerySchema, 'query'),
  controller.getDirectory
);

router.post(
  '/doctors',
  validate(onboardDoctorSchema),
  controller.createDoctor
);

router.post(
  '/nurses',
  validate(onboardNurseSchema),
  controller.createNurse
);

router.post(
  '/:userId/reset-credentials',
  validate(userIdParamSchema, 'params'),
  controller.postResetCredentials
);

router.patch(
  '/:userId/status',
  validate(userIdParamSchema, 'params'),
  validate(updateStaffStatusSchema),
  controller.patchStaffStatus
);

router.patch(
  '/:userId',
  validate(userIdParamSchema, 'params'),
  validate(updateDepartmentStaffSchema),
  controller.patchStaffProfile
);

module.exports = router;
