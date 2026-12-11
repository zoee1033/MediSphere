const mongoose = require('mongoose');
const crypto = require('crypto');

const labResultRowSchema = new mongoose.Schema(
  {
    parameter: { type: String, required: true, trim: true, maxlength: 120 },
    value: { type: String, required: true, trim: true, maxlength: 80 },
    unit: { type: String, trim: true, maxlength: 40, default: '' },
    referenceRange: { type: String, trim: true, maxlength: 80, default: '' },
    flag: {
      type: String,
      enum: ['NORMAL', 'HIGH', 'LOW', 'CRITICAL'],
      default: 'NORMAL',
    },
  },
  { _id: false }
);

const labReportSchema = new mongoose.Schema(
  {
    reportNumber: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true,
      default: () =>
        `LAB-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    },
    consultation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Consultation',
      default: null,
      index: true,
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true,
    },
    orderedByDoctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
      index: true,
    },
    testName: {
      type: String,
      required: [true, 'Test name is required'],
      trim: true,
      maxlength: 160,
    },
    testCategory: {
      type: String,
      enum: [
        'HEMATOLOGY',
        'BIOCHEMISTRY',
        'IMAGING',
        'MICROBIOLOGY',
        'CARDIOLOGY',
        'OTHER',
      ],
      default: 'OTHER',
    },
    priority: {
      type: String,
      enum: ['ROUTINE', 'URGENT'],
      default: 'ROUTINE',
    },
    status: {
      type: String,
      enum: ['ORDERED', 'SAMPLE_COLLECTED', 'RESULTS_READY', 'REVIEWED'],
      default: 'ORDERED',
      index: true,
    },
    results: {
      type: [labResultRowSchema],
      default: [],
    },
    summary: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    labCharge: {
      type: Number,
      min: 0,
      default: 0,
    },
    reviewedByDoctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    doctorReviewNotes: {
      type: String,
      trim: true,
      maxlength: 1000,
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

labReportSchema.index({ patient: 1, createdAt: -1 });
labReportSchema.index({ orderedByDoctor: 1, status: 1 });

module.exports = mongoose.model('LabReport', labReportSchema);
