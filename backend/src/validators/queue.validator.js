const { z } = require('zod');
const { objectIdSchema } = require('./common.validator');

const checkInSchema = z.object({
  priority: z.enum(['NORMAL', 'URGENT']).default('NORMAL'),
  notes: z.string().trim().max(300).optional().default(''),
});

const walkInSchema = z
  .object({
    patientId: objectIdSchema.optional(),
    walkInName: z.string().trim().min(2).max(120).optional(),
    walkInPhone: z.string().trim().max(30).optional().default(''),
    gender: z
      .enum(['male', 'female', 'other', 'prefer_not_to_say'])
      .optional()
      .default('prefer_not_to_say'),
    bloodGroup: z
      .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'UNKNOWN'])
      .optional()
      .default('UNKNOWN'),
    doctorId: objectIdSchema,
    priority: z.enum(['NORMAL', 'URGENT']).default('NORMAL'),
    reasonForVisit: z.string().trim().max(400).optional().default('Walk-in consultation'),
  })
  .refine((data) => Boolean(data.patientId || data.walkInName), {
    message: 'Select an existing patient or enter walk-in patient name',
    path: ['walkInName'],
  });

const updateQueueStatusSchema = z.object({
  status: z.enum([
    'WAITING',
    'CALLED',
    'IN_CONSULTATION',
    'COMPLETED',
    'CANCELLED',
    'SKIPPED',
  ]),
  notes: z.string().trim().max(300).optional(),
});

const queueQuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD')
    .optional(),
  departmentId: objectIdSchema.optional(),
  doctorId: objectIdSchema.optional(),
  lane: z.enum(['REGULAR', 'WALK_IN', 'EMERGENCY']).optional(),
  status: z
    .enum([
      'WAITING',
      'CALLED',
      'IN_CONSULTATION',
      'COMPLETED',
      'CANCELLED',
      'SKIPPED',
    ])
    .optional(),
});

const validateQrSchema = z.object({
  qrToken: z.string().trim().min(10, 'Valid QR check-in token is required').max(200),
});

const qrCheckInSchema = z.object({
  qrToken: z.string().trim().min(10, 'Valid QR check-in token is required').max(200),
  priority: z.enum(['NORMAL', 'URGENT']).default('NORMAL'),
  notes: z.string().trim().max(300).optional().default(''),
});

const registerEmergencySchema = z
  .object({
    patientId: objectIdSchema.optional(),
    walkInName: z.string().trim().min(2).max(120).optional(),
    walkInPhone: z.string().trim().max(30).optional().default(''),
    gender: z
      .enum(['male', 'female', 'other', 'prefer_not_to_say'])
      .optional()
      .default('prefer_not_to_say'),
    bloodGroup: z
      .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'UNKNOWN'])
      .optional()
      .default('UNKNOWN'),
    departmentId: objectIdSchema.optional(),
    assignedDoctorId: objectIdSchema.optional().nullable(),
    assignedNurseId: objectIdSchema.optional().nullable(),
    triageLevel: z
      .enum(['P1_RESUSCITATION', 'P2_EMERGENCY', 'P3_URGENT'])
      .default('P2_EMERGENCY'),
    chiefComplaint: z.string().trim().min(2, 'Chief complaint is required').max(500),
    vitals: z
      .object({
        bloodPressure: z.string().trim().max(20).optional().default(''),
        heartRateBpm: z.coerce.number().min(0).max(300).optional().nullable(),
        temperatureC: z.coerce.number().min(25).max(46).optional().nullable(),
        spo2Percent: z.coerce.number().min(0).max(100).optional().nullable(),
        respiratoryRate: z.coerce.number().min(0).max(80).optional().nullable(),
      })
      .optional(),
    notes: z.string().trim().max(600).optional().default(''),
  })
  .refine((data) => Boolean(data.patientId || data.walkInName), {
    message: 'Select an existing patient or enter emergency patient name',
    path: ['walkInName'],
  });

const updateEmergencyStatusSchema = z.object({
  status: z.enum(['TRIAGED', 'IN_TREATMENT', 'ADMITTED', 'STABILIZED', 'DISCHARGED']),
  assignedDoctorId: objectIdSchema.optional().nullable(),
  notes: z.string().trim().max(600).optional(),
});

module.exports = {
  checkInSchema,
  walkInSchema,
  updateQueueStatusSchema,
  queueQuerySchema,
  validateQrSchema,
  qrCheckInSchema,
  registerEmergencySchema,
  updateEmergencyStatusSchema,
};
