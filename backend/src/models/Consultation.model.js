const mongoose = require('mongoose');
const crypto = require('crypto');

const vitalsSchema = new mongoose.Schema(
  {
    bloodPressure: { type: String, trim: true, default: '' },
    heartRateBpm: { type: Number, min: 20, max: 300, default: null },
    temperatureC: { type: Number, min: 30, max: 45, default: null },
    spo2Percent: { type: Number, min: 40, max: 100, default: null },
    weightKg: { type: Number, min: 0.5, max: 400, default: null },
  },
  { _id: false }
);

const lineItemSchema = new mongoose.Schema(
  {
    description: { type: String, required: true, trim: true, maxlength: 160 },
    category: {
      type: String,
      enum: ['CONSULTATION', 'DIAGNOSTIC', 'PROCEDURE', 'WARD', 'OTHER'],
      default: 'CONSULTATION',
    },
    quantity: { type: Number, min: 1, default: 1 },
    unitPrice: { type: Number, min: 0, default: 0 },
    amount: { type: Number, min: 0, default: 0 },
  },
  { _id: false }
);

const billingSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      uppercase: true,
      trim: true,
      default: () =>
        `INV-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    },
    currency: { type: String, default: 'INR', trim: true, uppercase: true },
    lineItems: { type: [lineItemSchema], default: [] },
    consultationFee: { type: Number, min: 0, default: 0 },
    additionalCharges: { type: Number, min: 0, default: 0 },
    subtotal: { type: Number, min: 0, default: 0 },
    discountAmount: { type: Number, min: 0, default: 0 },
    taxPercent: { type: Number, min: 0, max: 100, default: 0 },
    taxAmount: { type: Number, min: 0, default: 0 },
    totalAmount: { type: Number, min: 0, default: 0 },
    paidAmount: { type: Number, min: 0, default: 0 },
    paymentStatus: {
      type: String,
      enum: ['PENDING', 'PARTIALLY_PAID', 'PAID', 'INSURANCE_PENDING', 'WAIVED'],
      default: 'PENDING',
    },
    paidAt: { type: Date, default: null },
  },
  { _id: false }
);

const consultationSchema = new mongoose.Schema(
  {
    consultationNumber: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true,
      default: () =>
        `CON-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    },
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      unique: true,
      sparse: true,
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
    },
    chiefComplaint: {
      type: String,
      required: [true, 'Chief complaint is required'],
      trim: true,
      maxlength: 500,
    },
    vitals: {
      type: vitalsSchema,
      default: () => ({}),
    },
    clinicalNotes: {
      type: String,
      trim: true,
      maxlength: 4000,
      default: '',
    },
    diagnosis: {
      type: String,
      required: [true, 'Diagnosis is required'],
      trim: true,
      maxlength: 500,
    },
    icdCode: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 24,
      default: '',
    },
    followUpDate: {
      type: String,
      default: null,
    },
    followUpInstructions: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    billing: {
      type: billingSchema,
      default: () => ({}),
    },
    status: {
      type: String,
      enum: ['IN_PROGRESS', 'COMPLETED'],
      default: 'COMPLETED',
      index: true,
    },
    completedAt: {
      type: Date,
      default: Date.now,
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

consultationSchema.index({ patient: 1, createdAt: -1 });
consultationSchema.index({ doctor: 1, createdAt: -1 });

module.exports = mongoose.model('Consultation', consultationSchema);
