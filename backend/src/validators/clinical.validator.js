const { z } = require('zod');
const { objectIdSchema } = require('./common.validator');

const createConsultationSchema = z.object({
  appointmentId: objectIdSchema.optional(),
  patientId: objectIdSchema.optional(),
  chiefComplaint: z.string().trim().min(2, 'Chief complaint is required').max(500),
  diagnosis: z.string().trim().min(2, 'Diagnosis is required').max(500),
  icdCode: z.string().trim().max(24).optional().default(''),
  clinicalNotes: z.string().trim().max(4000).optional().default(''),
  followUpDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'followUpDate must be YYYY-MM-DD')
    .optional()
    .nullable(),
  followUpInstructions: z.string().trim().max(1000).optional().default(''),
  vitals: z
    .object({
      bloodPressure: z.string().trim().max(20).optional().default(''),
      heartRateBpm: z.coerce.number().min(20).max(300).optional().nullable(),
      temperatureC: z.coerce.number().min(30).max(45).optional().nullable(),
      spo2Percent: z.coerce.number().min(40).max(100).optional().nullable(),
      weightKg: z.coerce.number().min(0.5).max(400).optional().nullable(),
    })
    .optional(),
  additionalCharges: z.coerce.number().min(0).optional().default(0),
  discountAmount: z.coerce.number().min(0).optional().default(0),
  taxPercent: z.coerce.number().min(0).max(100).optional().default(0),
  extraItems: z
    .array(
      z.object({
        description: z.string().trim().min(1).max(160),
        category: z
          .enum(['CONSULTATION', 'DIAGNOSTIC', 'PROCEDURE', 'WARD', 'OTHER'])
          .optional()
          .default('OTHER'),
        quantity: z.coerce.number().int().min(1).default(1),
        unitPrice: z.coerce.number().min(0),
      })
    )
    .optional()
    .default([]),
  completeAppointment: z.boolean().optional().default(true),
});

const createPrescriptionSchema = z.object({
  consultationId: objectIdSchema,
  medications: z
    .array(
      z.object({
        drugName: z.string().trim().min(1, 'Drug name required').max(160),
        dosage: z.string().trim().min(1, 'Dosage required').max(80),
        frequency: z.string().trim().min(1, 'Frequency required').max(100),
        durationDays: z.coerce.number().int().min(1).max(365),
        route: z.string().trim().max(40).optional().default('Oral'),
        instructions: z.string().trim().max(300).optional().default(''),
      })
    )
    .min(1, 'Include at least one medication'),
  generalInstructions: z.string().trim().max(1000).optional().default(''),
  validUntil: z.string().optional().nullable(),
});

const orderLabReportSchema = z.object({
  consultationId: objectIdSchema.optional().nullable(),
  patientId: objectIdSchema,
  testName: z.string().trim().min(2, 'Test name is required').max(160),
  testCategory: z
    .enum([
      'HEMATOLOGY',
      'BIOCHEMISTRY',
      'IMAGING',
      'MICROBIOLOGY',
      'CARDIOLOGY',
      'OTHER',
    ])
    .default('OTHER'),
  priority: z.enum(['ROUTINE', 'URGENT']).default('ROUTINE'),
  labCharge: z.coerce.number().min(0).optional().default(0),
});

const updateLabResultsSchema = z.object({
  status: z
    .enum(['SAMPLE_COLLECTED', 'RESULTS_READY'])
    .default('RESULTS_READY'),
  summary: z.string().trim().max(1000).optional().default(''),
  results: z
    .array(
      z.object({
        parameter: z.string().trim().min(1).max(120),
        value: z.string().trim().min(1).max(80),
        unit: z.string().trim().max(40).optional().default(''),
        referenceRange: z.string().trim().max(80).optional().default(''),
        flag: z.enum(['NORMAL', 'HIGH', 'LOW', 'CRITICAL']).default('NORMAL'),
      })
    )
    .default([]),
});

const reviewLabReportSchema = z.object({
  doctorReviewNotes: z
    .string()
    .trim()
    .min(2, 'Review notes are required')
    .max(1000),
});

const updateBillingStatusSchema = z.object({
  paymentStatus: z.enum([
    'PENDING',
    'PARTIALLY_PAID',
    'PAID',
    'INSURANCE_PENDING',
    'WAIVED',
  ]),
  paidAmount: z.coerce.number().min(0).optional(),
  discountAmount: z.coerce.number().min(0).optional(),
  taxPercent: z.coerce.number().min(0).max(100).optional(),
});

module.exports = {
  createConsultationSchema,
  createPrescriptionSchema,
  orderLabReportSchema,
  updateLabResultsSchema,
  reviewLabReportSchema,
  updateBillingStatusSchema,
};
