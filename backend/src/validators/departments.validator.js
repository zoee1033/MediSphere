const { z } = require('zod');
const { objectIdSchema } = require('./common.validator');

const createDepartmentSchema = z.object({
  name: z.string().trim().min(2, 'Department name is required').max(100),
  code: z.string().trim().min(2, 'Department code is required').max(16),
  description: z.string().trim().max(500).optional().default(''),
  floor: z.string().trim().max(100).optional().default(''),
  headOfDepartment: objectIdSchema.optional().nullable(),
});

const updateDepartmentSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  code: z.string().trim().min(2).max(16).optional(),
  description: z.string().trim().max(500).optional(),
  floor: z.string().trim().max(100).optional(),
  headOfDepartment: objectIdSchema.optional().nullable(),
  isActive: z.boolean().optional(),
});

module.exports = {
  createDepartmentSchema,
  updateDepartmentSchema,
};
