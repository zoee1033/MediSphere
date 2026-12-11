const { z } = require('zod');
const { ALL_APPOINTMENT_STATUSES } = require('../config/roles');
const { objectIdSchema, paginationQuerySchema } = require('./common.validator');

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const createAppointmentSchema = z.object({
  doctorId: objectIdSchema,
  patientId: objectIdSchema.optional(), // Required when Receptionist/Admin books on behalf of a patient
  scheduledDate: z.string().regex(DATE_REGEX, 'scheduledDate must be YYYY-MM-DD'),
  startTime: z.string().regex(TIME_REGEX, 'startTime must be HH:mm'),
  reasonForVisit: z.string().trim().max(400).optional().default(''),
  bookingType: z.enum(['ONLINE', 'RECEPTION', 'WALK_IN']).optional(),
});

const listAppointmentsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(ALL_APPOINTMENT_STATUSES).optional(),
  doctorId: objectIdSchema.optional(),
  departmentId: objectIdSchema.optional(),
  date: z.string().regex(DATE_REGEX).optional(),
  timeframe: z.enum(['upcoming', 'past', 'all']).default('all'),
});

const rescheduleAppointmentSchema = z.object({
  scheduledDate: z.string().regex(DATE_REGEX, 'scheduledDate must be YYYY-MM-DD'),
  startTime: z.string().regex(TIME_REGEX, 'startTime must be HH:mm'),
  reason: z.string().trim().max(300).optional().default(''),
});

const cancelAppointmentSchema = z.object({
  reason: z.string().trim().max(300).optional().default(''),
});

const updateAppointmentStatusSchema = z.object({
  status: z.enum(ALL_APPOINTMENT_STATUSES),
  notes: z.string().trim().max(1000).optional(),
});

const searchPatientsQuerySchema = z.object({
  search: z.string().trim().optional().default(''),
  limit: z.coerce.number().int().min(1).max(50).default(15),
});

module.exports = {
  createAppointmentSchema,
  listAppointmentsQuerySchema,
  rescheduleAppointmentSchema,
  cancelAppointmentSchema,
  updateAppointmentStatusSchema,
  searchPatientsQuerySchema,
};
