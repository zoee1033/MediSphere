const { z } = require('zod');
const { objectIdSchema } = require('./common.validator');
const { DOCUMENT_TYPES } = require('../models/PatientDocument.model');

const uploadDocumentSchema = z.object({
  patientId: objectIdSchema,
  doctorId: objectIdSchema.optional().nullable().or(z.literal('')),
  appointmentId: objectIdSchema.optional().nullable().or(z.literal('')),
  consultationId: objectIdSchema.optional().nullable().or(z.literal('')),
  documentType: z.enum(Object.values(DOCUMENT_TYPES)),
  title: z.string().trim().min(2, 'Document title is required').max(160),
  description: z.string().trim().max(1000).optional().default(''),
});

const listDocumentsQuerySchema = z.object({
  patientId: objectIdSchema.optional(),
  doctorId: objectIdSchema.optional(),
  documentType: z.enum(Object.values(DOCUMENT_TYPES)).optional(),
});

const verifyDocumentSchema = z.object({
  reviewNotes: z.string().trim().max(500).optional().default('Verified against clinical encounter'),
});

module.exports = {
  uploadDocumentSchema,
  listDocumentsQuerySchema,
  verifyDocumentSchema,
};
