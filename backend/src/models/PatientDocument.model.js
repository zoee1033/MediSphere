const mongoose = require('mongoose');
const crypto = require('crypto');

const DOCUMENT_TYPES = Object.freeze({
  PRESCRIPTION: 'PRESCRIPTION',
  LAB_REPORT: 'LAB_REPORT',
  XRAY_REPORT: 'XRAY_REPORT',
  SCAN_IMAGING: 'SCAN_IMAGING',
  DISCHARGE_SUMMARY: 'DISCHARGE_SUMMARY',
  OTHER: 'OTHER',
});

const patientDocumentSchema = new mongoose.Schema(
  {
    documentNumber: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true,
      default: () =>
        `DOC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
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
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      default: null,
      index: true,
    },
    consultation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Consultation',
      default: null,
      index: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    uploadedByRole: {
      type: String,
      required: true,
      trim: true,
    },
    documentType: {
      type: String,
      enum: Object.values(DOCUMENT_TYPES),
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Document title is required'],
      trim: true,
      maxlength: 160,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    sourceCategory: {
      type: String,
      enum: ['NURSE_UPLOADED', 'STAFF_UPLOADED'],
      default: 'NURSE_UPLOADED',
      immutable: true,
    },
    clinicalApprovalStatus: {
      type: String,
      enum: ['PENDING_DOCTOR_REVIEW', 'DOCTOR_VERIFIED'],
      default: 'PENDING_DOCTOR_REVIEW',
      index: true,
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
    reviewNotes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    storageKey: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
    originalFileName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    mimeType: {
      type: String,
      required: true,
      enum: ['application/pdf', 'image/jpeg', 'image/png'],
    },
    sizeBytes: {
      type: Number,
      required: true,
      min: 1,
    },
    sha256Checksum: {
      type: String,
      required: true,
    },
    isArchived: {
      type: Boolean,
      default: false,
      index: true,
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
        delete ret.storageKey;
        delete ret.__v;
        return ret;
      },
    },
  }
);

patientDocumentSchema.index({ patient: 1, documentType: 1, createdAt: -1 });
patientDocumentSchema.index({ doctor: 1, createdAt: -1 });

module.exports = mongoose.model('PatientDocument', patientDocumentSchema);
module.exports.DOCUMENT_TYPES = DOCUMENT_TYPES;
