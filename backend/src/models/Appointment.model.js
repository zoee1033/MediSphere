const mongoose = require('mongoose');
const crypto = require('crypto');
const {
  ALL_APPOINTMENT_STATUSES,
  APPOINTMENT_STATUSES,
} = require('../config/roles');

const ACTIVE_BOOKING_STATUSES = [
  APPOINTMENT_STATUSES.PENDING,
  APPOINTMENT_STATUSES.CONFIRMED,
  APPOINTMENT_STATUSES.CHECKED_IN,
  APPOINTMENT_STATUSES.WAITING,
  APPOINTMENT_STATUSES.IN_CONSULTATION,
];

const appointmentSchema = new mongoose.Schema(
  {
    appointmentNumber: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true,
      default: () =>
        `APT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true,
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
      index: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
      index: true,
    },
    bookedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    scheduledDate: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'scheduledDate must be YYYY-MM-DD'],
      index: true,
    },
    startTime: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'startTime must be HH:mm'],
    },
    endTime: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'endTime must be HH:mm'],
    },
    scheduledStartAt: {
      type: Date,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: {
        values: ALL_APPOINTMENT_STATUSES,
        message: 'Invalid appointment status',
      },
      default: APPOINTMENT_STATUSES.CONFIRMED,
      index: true,
    },
    bookingType: {
      type: String,
      enum: ['ONLINE', 'RECEPTION', 'WALK_IN'],
      default: 'ONLINE',
    },
    reasonForVisit: {
      type: String,
      trim: true,
      maxlength: [400, 'Reason for visit cannot exceed 400 characters'],
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Notes cannot exceed 1000 characters'],
      default: '',
    },
    cancellationReason: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    rescheduledFrom: {
      date: { type: String, default: null },
      startTime: { type: String, default: null },
      rescheduledAt: { type: Date, default: null },
    },
    qrTokenHash: {
      type: String,
      unique: true,
      sparse: true,
      select: false,
    },
    qrGeneratedAt: {
      type: Date,
      default: null,
    },
    qrExpiresAt: {
      type: Date,
      default: null,
    },
    qrVerifiedAt: {
      type: Date,
      default: null,
    },
    qrVerifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    qrUsedAt: {
      type: Date,
      default: null,
    },
    checkedInAt: {
      type: Date,
      default: null,
    },
    consultationStartedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    isDemoData: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Atomic database-level guard against double booking a doctor's active slot
appointmentSchema.index(
  { doctor: 1, scheduledDate: 1, startTime: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ACTIVE_BOOKING_STATUSES },
    },
  }
);

// Prevent the same patient from double-booking overlapping time slots
appointmentSchema.index(
  { patient: 1, scheduledDate: 1, startTime: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ACTIVE_BOOKING_STATUSES },
    },
  }
);

appointmentSchema.index({ doctor: 1, scheduledStartAt: 1 });
appointmentSchema.index({ patient: 1, scheduledStartAt: -1 });

module.exports = mongoose.model('Appointment', appointmentSchema);
module.exports.ACTIVE_BOOKING_STATUSES = ACTIVE_BOOKING_STATUSES;
