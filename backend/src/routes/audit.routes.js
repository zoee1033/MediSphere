const express = require('express');
const usersController = require('../controllers/users.controller');
const { protect, authorize } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { ROLES } = require('../config/roles');
const { listAuditLogsQuerySchema } = require('../validators/users.validator');

const router = express.Router();

router.use(protect, authorize(ROLES.ADMINISTRATOR));

router.get(
  '/',
  validate(listAuditLogsQuerySchema, 'query'),
  usersController.getAuditLogs
);

module.exports = router;
