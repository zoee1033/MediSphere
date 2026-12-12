const { z } = require('zod');
const { ALL_ROLES } = require('../config/roles');
const { objectIdSchema, paginationQuerySchema } = require('./common.validator');

const listUsersQuerySchema = paginationQuerySchema.extend({
  role: z.enum(ALL_ROLES).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

const adminCreateUserSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  phone: z.string().trim().max(30).optional().default(''),
  role: z.enum(ALL_ROLES),
  departmentId: objectIdSchema.optional().nullable(),
  // Doctor-specific
  specialization: z.string().trim().max(120).optional(),
  licenseNumber: z.string().trim().max(60).optional(),
  yearsOfExperience: z.coerce.number().min(0).max(70).optional(),
  consultationFee: z.coerce.number().min(0).optional(),
  roomNumber: z.string().trim().max(40).optional(),
  // Staff-specific
  designation: z.string().trim().max(120).optional(),
  assignedWard: z.string().trim().max(80).optional(),
  shiftPreference: z
    .enum(['MORNING', 'EVENING', 'NIGHT', 'ROTATIONAL'])
    .optional(),
  // Patient-specific
  gender: z
    .enum(['male', 'female', 'other', 'prefer_not_to_say'])
    .optional(),
  bloodGroup: z
    .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'UNKNOWN'])
    .optional(),
});

const adminUpdateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(30).optional(),
  departmentId: objectIdSchema.optional().nullable(),
  designation: z.string().trim().max(120).optional(),
  assignedWard: z.string().trim().max(80).optional(),
  isActive: z.boolean().optional(),
});

const updateUserStatusSchema = z.object({
  isActive: z.boolean(),
  reason: z.string().trim().max(250).optional().default(''),
});

const listAuditLogsQuerySchema = paginationQuerySchema.extend({
  action: z.string().trim().optional(),
  status: z.enum(['SUCCESS', 'FAILURE']).optional(),
  resourceType: z.string().trim().optional(),
});

module.exports = {
  listUsersQuerySchema,
  adminCreateUserSchema,
  adminUpdateUserSchema,
  updateUserStatusSchema,
  listAuditLogsQuerySchema,
};
