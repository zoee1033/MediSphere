const { z } = require('zod');
const { ALL_ROLES } = require('../config/roles');

const registerPatientSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
  phone: z.string().trim().max(30).optional().default(''),
  dateOfBirth: z
    .string()
    .optional()
    .refine(
      (val) => !val || !Number.isNaN(Date.parse(val)),
      'Invalid date of birth'
    ),
  gender: z
    .enum(['male', 'female', 'other', 'prefer_not_to_say'])
    .optional()
    .default('prefer_not_to_say'),
  bloodGroup: z
    .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'UNKNOWN'])
    .optional()
    .default('UNKNOWN'),
  address: z.string().trim().max(300).optional().default(''),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
  role: z.enum(ALL_ROLES).optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128, 'Password is too long'),
});

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(30).optional(),
  // Patient profile fields
  dateOfBirth: z
    .string()
    .optional()
    .refine(
      (val) => !val || !Number.isNaN(Date.parse(val)),
      'Invalid date of birth'
    ),
  gender: z.enum(['male', 'female', 'other', 'prefer_not_to_say']).optional(),
  bloodGroup: z
    .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'UNKNOWN'])
    .optional(),
  address: z.string().trim().max(300).optional(),
  allergies: z.array(z.string().trim().min(1)).optional(),
  chronicConditions: z.array(z.string().trim().min(1)).optional(),
  emergencyContact: z
    .object({
      name: z.string().trim().max(120).optional().default(''),
      relationship: z.string().trim().max(60).optional().default(''),
      phone: z.string().trim().max(30).optional().default(''),
    })
    .optional(),
  // Doctor profile fields
  specialization: z.string().trim().min(2).max(120).optional(),
  qualifications: z.array(z.string().trim().min(1)).optional(),
  bio: z.string().trim().max(1000).optional(),
  roomNumber: z.string().trim().max(40).optional(),
  isAvailableForBooking: z.boolean().optional(),
  // Staff profile fields
  assignedWard: z.string().trim().max(80).optional(),
  shiftPreference: z
    .enum(['MORNING', 'EVENING', 'NIGHT', 'ROTATIONAL'])
    .optional(),
});

module.exports = {
  registerPatientSchema,
  loginSchema,
  changePasswordSchema,
  updateProfileSchema,
};
