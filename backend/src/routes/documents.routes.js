const express = require('express');
const { z } = require('zod');
const documentsController = require('../controllers/documents.controller');
const { protect, authorize } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { handleDocumentUploadMiddleware } = require('../middleware/upload.middleware');
const { ROLES } = require('../config/roles');
const { objectIdSchema } = require('../validators/common.validator');
const {
  uploadDocumentSchema,
  listDocumentsQuerySchema,
  verifyDocumentSchema,
} = require('../validators/documents.validator');

const router = express.Router();
const idParam = z.object({ id: objectIdSchema });
const patientIdParam = z.object({ patientId: objectIdSchema });

router.use(protect);

router.get(
  '/patients/search',
  authorize(ROLES.NURSE, ROLES.DOCTOR, ROLES.ADMINISTRATOR),
  documentsController.searchPatients
);

router.get(
  '/patients/:patientId/context',
  authorize(ROLES.NURSE, ROLES.DOCTOR, ROLES.ADMINISTRATOR),
  validate(patientIdParam, 'params'),
  documentsController.getPatientContext
);

router.get(
  '/',
  authorize(ROLES.PATIENT, ROLES.DOCTOR, ROLES.NURSE, ROLES.ADMINISTRATOR),
  validate(listDocumentsQuerySchema, 'query'),
  documentsController.listDocuments
);

router.post(
  '/',
  authorize(ROLES.NURSE, ROLES.DOCTOR, ROLES.ADMINISTRATOR),
  handleDocumentUploadMiddleware,
  validate(uploadDocumentSchema),
  documentsController.uploadDocument
);

router.get(
  '/:id',
  authorize(ROLES.PATIENT, ROLES.DOCTOR, ROLES.NURSE, ROLES.ADMINISTRATOR),
  validate(idParam, 'params'),
  documentsController.getDocumentById
);

router.get(
  '/:id/file',
  authorize(ROLES.PATIENT, ROLES.DOCTOR, ROLES.NURSE, ROLES.ADMINISTRATOR),
  validate(idParam, 'params'),
  documentsController.downloadDocumentFile
);

router.patch(
  '/:id/verify',
  authorize(ROLES.DOCTOR),
  validate(idParam, 'params'),
  validate(verifyDocumentSchema),
  documentsController.verifyDocument
);

module.exports = router;
