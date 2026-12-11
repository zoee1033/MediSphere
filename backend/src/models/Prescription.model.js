const mongoose = require('mongoose');
const crypto = require('crypto');

const medicationItemSchema = new mongoose.Schema(
  {
    drugName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    dosage: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    frequency: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    durationDays: {
      type: Number,
      required: true,
      min: 1,
      max: 365,
    },
    route: {
      type: String,
      trim: true,
      default: 'Oral',
    },
    instructions: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
  },
  { _id: false }
);

const prescriptionSchema = new mongoose.Schema(
  {
    prescriptionNumber: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true,
      default: () =>
        `RX-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    },
    consultation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Consultation',
      required: true,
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
      required: true,
      index: true,
    },
    medications: {
      type: [medicationItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one medication is required',
      },
    },
    generalInstructions: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    validUntil: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'COMPLETED', 'CANCELLED'],
      default: 'ACTIVE',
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

prescriptionSchema.index({ patient: 1, createdAt: -1 });

module.exports = mongoose.model('Prescription', prescriptionSchema);
