const { z } = require('zod');
const { objectIdSchema } = require('./common.validator');

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

function normalizeStringArray(val) {
  if (Array.isArray(val)) {
    return val.map((item) => String(item || '').trim()).filter(Boolean);
  }
  if (typeof val === 'string') {
    return val
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

const qualificationsField = z
  .union([z.array(z.string()), z.string()])
  .transform(normalizeStringArray)
  .refine((arr) => arr.length >= 1, 'At least one qualification is required');

const onboardDoctorSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  phone: z.string().trim().min(6, 'Phone number is required').max(30),
  employeeId: z
    .string()
    .trim()
    .max(40)
    .optional()
    .transform((v) => (v ? v.toUpperCase() : undefined)),
  licenseNumber: z
    .string()
    .trim()
    .min(2, 'Medical registration number is required')
    .max(60)
    .toUpperCase(),
  specialization: z.string().trim().min(2, 'Specialization is required').max(120),
  departmentId: objectIdSchema.optional().nullable(),
  qualifications: qualificationsField,
  yearsOfExperience: z.coerce.number().min(0).max(70).default(0),
  consultationFee: z.coerce.number().min(0).max(100000).default(500),
  roomNumber: z.string().trim().max(40).optional().default(''),
  bio: z.string().trim().max(1000).optional().default(''),
  isAvailableForBooking: z.boolean().optional().default(true),
  slotDurationMinutes: z.coerce.number().int().min(5).max(120).optional().default(15),
  startTime: z.string().regex(TIME_REGEX, 'startTime must be HH:mm').optional().default('09:00'),
  endTime: z.string().regex(TIME_REGEX, 'endTime must be HH:mm').optional().default('17:00'),
  workingDays: z
    .array(z.coerce.number().int().min(0).max(6))
    .optional()
    .default([1, 2, 3, 4, 5, 6]),
});

const onboardNurseSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  phone: z.string().trim().min(6, 'Phone number is required').max(30),
  employeeId: z
    .string()
    .trim()
    .max(40)
    .optional()
    .transform((v) => (v ? v.toUpperCase() : undefined)),
  registrationNumber: z
    .string()
    .trim()
    .max(60)
    .optional()
    .transform((v) => (v ? v.toUpperCase() : undefined)),
  qualifications: qualificationsField,
  yearsOfExperience: z.coerce.number().min(0).max(70).default(0),
  departmentId: objectIdSchema.optional().nullable(),
  designation: z.string().trim().max(120).optional().default('Registered Nurse'),
  assignedWard: z.string().trim().max(80).optional().default(''),
  shiftPreference: z
    .enum(['MORNING', 'EVENING', 'NIGHT', 'ROTATIONAL'])
    .optional()
    .default('MORNING'),
  createInitialShift: z.boolean().optional().default(true),
});

const listDepartmentStaffQuerySchema = z.object({
  search: z.string().trim().optional().default(''),
  role: z.enum(['doctor', 'nurse']).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  onboardingStatus: z.enum(['PENDING', 'COMPLETED']).optional(),
  departmentId: objectIdSchema.optional(),
});

const updateDepartmentStaffSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().min(6).max(30).optional(),
  specialization: z.string().trim().min(2).max(120).optional(),
  qualifications: z
    .union([z.array(z.string()), z.string()])
    .transform(normalizeStringArray)
    .optional(),
  yearsOfExperience: z.coerce.number().min(0).max(70).optional(),
  consultationFee: z.coerce.number().min(0).max(100000).optional(),
  roomNumber: z.string().trim().max(40).optional(),
  isAvailableForBooking: z.boolean().optional(),
  designation: z.string().trim().max(120).optional(),
  assignedWard: z.string().trim().max(80).optional(),
  shiftPreference: z
    .enum(['MORNING', 'EVENING', 'NIGHT', 'ROTATIONAL'])
    .optional(),
  registrationNumber: z
    .string()
    .trim()
    .max(60)
    .optional()
    .transform((v) => (v === undefined ? undefined : v ? v.toUpperCase() : null)),
});

const updateStaffStatusSchema = z.object({
  isActive: z.boolean(),
  reason: z.string().trim().max(250).optional().default(''),
});

module.exports = {
  onboardDoctorSchema,
  onboardNurseSchema,
  listDepartmentStaffQuerySchema,
  updateDepartmentStaffSchema,
  updateStaffStatusSchema,
};
