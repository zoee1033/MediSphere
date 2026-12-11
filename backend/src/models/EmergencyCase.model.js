const mongoose = require('mongoose');
const crypto = require('crypto');

const TRIAGE_LEVELS = Object.freeze({
  P1_RESUSCITATION: 'P1_RESUSCITATION',
  P2_EMERGENCY: 'P2_EMERGENCY',
  P3_URGENT: 'P3_URGENT',
});

const EMERGENCY_STATUSES = Object.freeze({
  TRIAGED: 'TRIAGED',
  IN_TREATMENT: 'IN_TREATMENT',
  ADMITTED: 'ADMITTED',
  STABILIZED: 'STABILIZED',
  DISCHARGED: 'DISCHARGED',
});

const emergencyVitalsSchema = new mongoose.Schema(
  {
    bloodPressure: { type: String, trim: true, default: '' },
    heartRateBpm: { type: Number, min: 0, max: 300, default: null },
    temperatureC: { type: Number, min: 25, max: 46, default: null },
    spo2Percent: { type: Number, min: 0, max: 100, default: null },
    respiratoryRate: { type: Number, min: 0, max: 80, default: null },
  },
  { _id: false }
);

const emergencyCaseSchema = new mongoose.Schema(
  {
    caseNumber: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true,
      default: () =>
        `EMG-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
      index: true,
    },
    assignedDoctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      default: null,
      index: true,
    },
    assignedNurse: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
      default: null,
    },
    triageLevel: {
      type: String,
      enum: Object.values(TRIAGE_LEVELS),
      required: true,
      default: TRIAGE_LEVELS.P2_EMERGENCY,
      index: true,
    },
    chiefComplaint: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    vitals: {
      type: emergencyVitalsSchema,
      default: () => ({}),
    },
    arrivalTime: {
      type: Date,
      default: Date.now,
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(EMERGENCY_STATUSES),
      default: EMERGENCY_STATUSES.TRIAGED,
      index: true,
    },
    queueToken: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'QueueToken',
      default: null,
    },
    admission: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admission',
      default: null,
    },
    registeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 600,
      default: '',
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

emergencyCaseSchema.index({ status: 1, triageLevel: 1, arrivalTime: 1 });

module.exports = mongoose.model('EmergencyCase', emergencyCaseSchema);
module.exports.TRIAGE_LEVELS = TRIAGE_LEVELS;
module.exports.EMERGENCY_STATUSES = EMERGENCY_STATUSES;
