const express = require('express');
const { z } = require('zod');
const departmentsController = require('../controllers/departments.controller');
const { protect, authorize } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { ROLES } = require('../config/roles');
const { objectIdSchema } = require('../validators/common.validator');
const {
  createDepartmentSchema,
  updateDepartmentSchema,
} = require('../validators/departments.validator');

const router = express.Router();
const idParamSchema = z.object({ id: objectIdSchema });

router.use(protect);

router.get('/', departmentsController.getDepartments);

router.post(
  '/',
  authorize(ROLES.ADMINISTRATOR),
  validate(createDepartmentSchema),
  departmentsController.createDepartment
);

router.patch(
  '/:id',
  authorize(ROLES.ADMINISTRATOR),
  validate(idParamSchema, 'params'),
  validate(updateDepartmentSchema),
  departmentsController.updateDepartment
);

module.exports = router;
