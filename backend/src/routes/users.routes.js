const express = require('express');
const { z } = require('zod');
const usersController = require('../controllers/users.controller');
const { protect, authorize } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { ROLES } = require('../config/roles');
const { objectIdSchema } = require('../validators/common.validator');
const {
  listUsersQuerySchema,
  adminCreateUserSchema,
  adminUpdateUserSchema,
  updateUserStatusSchema,
} = require('../validators/users.validator');

const router = express.Router();

const idParamSchema = z.object({ id: objectIdSchema });

router.use(protect);

router.get(
  '/departments',
  authorize(
    ROLES.ADMINISTRATOR,
    ROLES.DEPARTMENT_HEAD,
    ROLES.RECEPTIONIST,
    ROLES.DOCTOR,
    ROLES.NURSE,
    ROLES.PATIENT
  ),
  usersController.getDepartments
);

router.get(
  '/',
  authorize(ROLES.ADMINISTRATOR, ROLES.DEPARTMENT_HEAD),
  validate(listUsersQuerySchema, 'query'),
  usersController.getUsers
);

router.get(
  '/:id',
  authorize(ROLES.ADMINISTRATOR, ROLES.DEPARTMENT_HEAD),
  validate(idParamSchema, 'params'),
  usersController.getUserById
);

router.post(
  '/',
  authorize(ROLES.ADMINISTRATOR),
  validate(adminCreateUserSchema),
  usersController.createUser
);

router.patch(
  '/:id',
  authorize(ROLES.ADMINISTRATOR),
  validate(idParamSchema, 'params'),
  validate(adminUpdateUserSchema),
  usersController.updateUser
);

router.patch(
  '/:id/status',
  authorize(ROLES.ADMINISTRATOR),
  validate(idParamSchema, 'params'),
  validate(updateUserStatusSchema),
  usersController.patchUserStatus
);

module.exports = router;
