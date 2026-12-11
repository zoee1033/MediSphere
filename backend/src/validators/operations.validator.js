const { z } = require('zod');
const { objectIdSchema } = require('./common.validator');

const createBedSchema = z.object({
  bedNumber: z.string().trim().min(2).max(32),
  wardName: z.string().trim().min(2).max(100),
  departmentId: objectIdSchema,
  bedType: z
    .enum(['GENERAL', 'ICU', 'CCU', 'STEP_DOWN', 'ISOLATION', 'PEDIATRIC'])
    .default('GENERAL'),
  floor: z.string().trim().max(60).optional().default(''),
  notes: z.string().trim().max(300).optional().default(''),
});

const updateBedStatusSchema = z.object({
  status: z.enum(['AVAILABLE', 'CLEANING', 'MAINTENANCE', 'RESERVED']),
  notes: z.string().trim().max(300).optional(),
});

const createAdmissionSchema = z.object({
  patientId: objectIdSchema,
  doctorId: objectIdSchema,
  bedId: objectIdSchema,
  admissionType: z.enum(['EMERGENCY', 'ELECTIVE', 'TRANSFER']).default('ELECTIVE'),
  reasonForAdmission: z.string().trim().min(3).max(500),
});

const transferAdmissionSchema = z.object({
  targetBedId: objectIdSchema,
  reason: z.string().trim().max(300).optional().default('Clinical transfer'),
});

const dischargeAdmissionSchema = z.object({
  dischargeNotes: z.string().trim().max(1000).optional().default(''),
});

const createNursingTaskSchema = z.object({
  title: z.string().trim().min(2).max(200),
  priority: z.enum(['NORMAL', 'URGENT']).default('NORMAL'),
  dueTime: z.string().trim().max(40).optional().default(''),
});

const updateNursingTaskSchema = z.object({
  status: z.enum(['PENDING', 'DONE']),
});

const createShiftSchema = z.object({
  staffUserId: objectIdSchema,
  departmentId: objectIdSchema,
  shiftDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'shiftDate must be YYYY-MM-DD'),
  shiftType: z.enum(['MORNING', 'EVENING', 'NIGHT']),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  assignedWard: z.string().trim().max(100).optional().default(''),
  notes: z.string().trim().max(300).optional().default(''),
});

const updateShiftStatusSchema = z.object({
  status: z.enum(['SCHEDULED', 'ACTIVE', 'COMPLETED', 'ABSENT']),
});

const createTheatreSchema = z.object({
  theatreCode: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(120),
  departmentId: objectIdSchema.optional().nullable(),
  floor: z.string().trim().max(60).optional().default(''),
});

const updateTheatreStatusSchema = z.object({
  status: z.enum(['AVAILABLE', 'IN_SURGERY', 'CLEANING', 'MAINTENANCE']),
  activeProcedureName: z.string().trim().max(200).optional().default(''),
});

const scheduleSurgerySchema = z.object({
  procedureName: z.string().trim().min(2).max(200),
  surgeonId: objectIdSchema,
  patientId: objectIdSchema,
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});

module.exports = {
  createBedSchema,
  updateBedStatusSchema,
  createAdmissionSchema,
  transferAdmissionSchema,
  dischargeAdmissionSchema,
  createNursingTaskSchema,
  updateNursingTaskSchema,
  createShiftSchema,
  updateShiftStatusSchema,
  createTheatreSchema,
  updateTheatreStatusSchema,
  scheduleSurgerySchema,
};
