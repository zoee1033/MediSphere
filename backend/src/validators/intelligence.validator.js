const { z } = require('zod');
const { objectIdSchema } = require('./common.validator');

const forecastQuerySchema = z.object({
  horizonHours: z.coerce.number().int().min(12).max(168).default(48),
});

const simulationSchema = z.object({
  scenarioType: z
    .enum([
      'MASS_CASUALTY',
      'RESPIRATORY_SURGE',
      'ICU_OVERFLOW',
      'STAFF_SHORTAGE',
    ])
    .default('MASS_CASUALTY'),
  incomingPatients: z.coerce.number().int().min(0).max(500).default(25),
  durationHours: z.coerce.number().int().min(4).max(72).default(12),
  staffReductionPercent: z.coerce.number().int().min(0).max(80).default(0),
  targetDepartmentId: objectIdSchema.optional().nullable().or(z.literal('')),
  additionalDoctors: z.coerce.number().int().min(0).max(25).default(0),
  additionalNurses: z.coerce.number().int().min(0).max(40).default(0),
});

const reviewRecommendationSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  reviewNotes: z.string().trim().max(500).optional().default(''),
});

const updateSettingsSchema = z.object({
  hospitalName: z.string().trim().min(2).max(120).optional(),
  appointmentCancelWindowHours: z.coerce.number().int().min(0).max(168).optional(),
  appointmentRescheduleWindowHours: z.coerce.number().int().min(0).max(168).optional(),
  defaultConsultationDurationMin: z.coerce.number().int().min(5).max(120).optional(),
  bedOccupancyAlertThresholdPercent: z.coerce.number().int().min(50).max(99).optional(),
  queueWaitAlertMinutes: z.coerce.number().int().min(10).max(240).optional(),
  enableWalkInIntake: z.boolean().optional(),
});

module.exports = {
  forecastQuerySchema,
  simulationSchema,
  reviewRecommendationSchema,
  updateSettingsSchema,
};
