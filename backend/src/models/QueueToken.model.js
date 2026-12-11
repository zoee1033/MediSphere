const mongoose = require('mongoose');

const QUEUE_TOKEN_STATUSES = Object.freeze({
  WAITING: 'WAITING',
  CALLED: 'CALLED',
  IN_CONSULTATION: 'IN_CONSULTATION',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  SKIPPED: 'SKIPPED',
});

const queueTokenSchema = new mongoose.Schema(
  {
    tokenNumber: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    sequenceNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    queueDate: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'queueDate must be YYYY-MM-DD'],
      index: true,
    },
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      default: null,
      index: {
        unique: true,
        partialFilterExpression: { appointment: { $type: 'objectId' } },
      },
    },
    emergencyCase: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EmergencyCase',
      default: null,
      index: true,
    },
    lane: {
      type: String,
      enum: ['REGULAR', 'WALK_IN', 'EMERGENCY'],
      default: 'REGULAR',
      index: true,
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
      default: null,
      index: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
      index: true,
    },
    priority: {
      type: String,
      enum: ['NORMAL', 'URGENT'],
      default: 'NORMAL',
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(QUEUE_TOKEN_STATUSES),
      default: QUEUE_TOKEN_STATUSES.WAITING,
      index: true,
    },
    estimatedWaitMinutes: {
      type: Number,
      min: 0,
      default: 0,
    },
    checkedInBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    checkedInAt: {
      type: Date,
      default: Date.now,
    },
    calledAt: {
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
    notes: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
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

queueTokenSchema.index(
  { queueDate: 1, department: 1, sequenceNumber: 1 },
  { unique: true }
);
queueTokenSchema.index({ queueDate: 1, doctor: 1, status: 1 });

module.exports = mongoose.model('QueueToken', queueTokenSchema);
module.exports.QUEUE_TOKEN_STATUSES = QUEUE_TOKEN_STATUSES;
