const express = require('express');
const healthRoutes = require('./health.routes');
const authRoutes = require('./auth.routes');
const usersRoutes = require('./users.routes');
const auditRoutes = require('./audit.routes');
const departmentsRoutes = require('./departments.routes');
const doctorsRoutes = require('./doctors.routes');
const appointmentsRoutes = require('./appointments.routes');
const queueRoutes = require('./queue.routes');
const notificationsRoutes = require('./notifications.routes');
const clinicalRoutes = require('./clinical.routes');
const documentsRoutes = require('./documents.routes');
const departmentStaffRoutes = require('./departmentStaff.routes');
const operationsRoutes = require('./operations.routes');
const intelligenceRoutes = require('./intelligence.routes');
const ApiResponse = require('../utils/ApiResponse');

const router = express.Router();

router.get('/', (req, res) => {
  return ApiResponse.ok(
    res,
    {
      api: 'MediSphere API',
      version: 'v1',
      phase: 7,
      endpoints: {
        health: '/api/v1/health',
        auth: '/api/v1/auth',
        users: '/api/v1/users',
        auditLogs: '/api/v1/audit-logs',
        departments: '/api/v1/departments',
        doctors: '/api/v1/doctors',
        appointments: '/api/v1/appointments',
        queue: '/api/v1/queue',
        notifications: '/api/v1/notifications',
        clinical: '/api/v1/clinical',
        documents: '/api/v1/documents',
        departmentStaff: '/api/v1/department-staff',
        operations: '/api/v1/operations',
        intelligence: '/api/v1/intelligence',
      },
    },
    'MediSphere API v1'
  );
});

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/audit-logs', auditRoutes);
router.use('/departments', departmentsRoutes);
router.use('/doctors', doctorsRoutes);
router.use('/appointments', appointmentsRoutes);
router.use('/queue', queueRoutes);
router.use('/notifications', notificationsRoutes);
router.use('/clinical', clinicalRoutes);
router.use('/documents', documentsRoutes);
router.use('/department-staff', departmentStaffRoutes);
router.use('/operations', operationsRoutes);
router.use('/intelligence', intelligenceRoutes);

module.exports = router;
