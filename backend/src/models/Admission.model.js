const mongoose = require('mongoose');
const crypto = require('crypto');

const nursingTaskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    priority: {
      type: String,
      enum: ['NORMAL', 'URGENT'],
      default: 'NORMAL',
    },
    status: {
      type: String,
      enum: ['PENDING', 'DONE'],
      default: 'PENDING',
    },
    dueTime: { type: String, trim: true, default: '' },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    completedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const transferRecordSchema = new mongoose.Schema(
  {
    fromBedNumber: { type: String, required: true },
    toBedNumber: { type: String, required: true },
    fromWard: { type: String, default: '' },
    toWard: { type: String, default: '' },
    transferredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    transferredAt: { type: Date, default: Date.now },
    reason: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const admissionSchema = new mongoose.Schema(
  {
    admissionNumber: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true,
      default: () =>
        `ADM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
    },
    admittingDoctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
      index: true,
    },
    bed: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bed',
      required: true,
    },
    wardName: {
      type: String,
      trim: true,
      default: '',
    },
    admissionType: {
      type: String,
      enum: ['EMERGENCY', 'ELECTIVE', 'TRANSFER'],
      default: 'ELECTIVE',
    },
    reasonForAdmission: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: ['ADMITTED', 'DISCHARGED'],
      default: 'ADMITTED',
      index: true,
    },
    admittedAt: {
      type: Date,
      default: Date.now,
    },
    dischargedAt: {
      type: Date,
      default: null,
    },
    dischargeNotes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    nursingTasks: {
      type: [nursingTaskSchema],
      default: [],
    },
    transferHistory: {
      type: [transferRecordSchema],
      default: [],
    },
    billing: {
      invoiceNumber: {
        type: String,
        uppercase: true,
        trim: true,
        default: () =>
          `INV-ADM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      },
      currency: { type: String, default: 'INR', uppercase: true },
      dailyWardRate: { type: Number, min: 0, default: 1500 },
      daysBilled: { type: Number, min: 1, default: 1 },
      subtotal: { type: Number, min: 0, default: 1500 },
      discountAmount: { type: Number, min: 0, default: 0 },
      taxPercent: { type: Number, min: 0, max: 100, default: 0 },
      taxAmount: { type: Number, min: 0, default: 0 },
      totalAmount: { type: Number, min: 0, default: 1500 },
      paidAmount: { type: Number, min: 0, default: 0 },
      paymentStatus: {
        type: String,
        enum: ['PENDING', 'PARTIALLY_PAID', 'PAID', 'INSURANCE_PENDING', 'WAIVED'],
        default: 'PENDING',
      },
      paidAt: { type: Date, default: null },
      lineItems: { type: [mongoose.Schema.Types.Mixed], default: [] },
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

// Prevent simultaneous active admissions for the same patient
admissionSchema.index(
  { patient: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'ADMITTED' },
  }
);

module.exports = mongoose.model('Admission', admissionSchema);
