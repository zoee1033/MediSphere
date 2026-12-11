const { z } = require('zod');
const { objectIdSchema, paginationQuerySchema } = require('./common.validator');

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const listDoctorsQuerySchema = paginationQuerySchema.extend({
  departmentId: objectIdSchema.optional(),
  specialization: z.string().trim().optional(),
  availableOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

const doctorSlotsQuerySchema = z.object({
  date: z.string().regex(DATE_REGEX, 'date must be in YYYY-MM-DD format'),
});

const weeklySlotItemSchema = z.object({
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  isWorking: z.boolean(),
  startTime: z.string().regex(TIME_REGEX, 'startTime must be HH:mm').default('09:00'),
  endTime: z.string().regex(TIME_REGEX, 'endTime must be HH:mm').default('17:00'),
  breakStart: z.string().regex(TIME_REGEX, 'breakStart must be HH:mm').optional().default('13:00'),
  breakEnd: z.string().regex(TIME_REGEX, 'breakEnd must be HH:mm').optional().default('14:00'),
  slotDurationMinutes: z.coerce.number().int().min(5).max(120).default(15),
});

const dateOverrideItemSchema = z.object({
  date: z.string().regex(DATE_REGEX, 'date must be YYYY-MM-DD'),
  isAvailable: z.boolean(),
  startTime: z.string().regex(TIME_REGEX, 'startTime must be HH:mm').optional().default('09:00'),
  endTime: z.string().regex(TIME_REGEX, 'endTime must be HH:mm').optional().default('17:00'),
  slotDurationMinutes: z.coerce.number().int().min(5).max(120).optional().default(15),
  reason: z.string().trim().max(200).optional().default(''),
});

const updateScheduleSchema = z.object({
  weeklySlots: z.array(weeklySlotItemSchema).min(1).max(7).optional(),
  dateOverrides: z.array(dateOverrideItemSchema).max(60).optional(),
});

module.exports = {
  listDoctorsQuerySchema,
  doctorSlotsQuerySchema,
  updateScheduleSchema,
};
