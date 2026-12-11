const mongoose = require('mongoose');
const crypto = require('crypto');

const emergencyContactSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, default: '' },
    relationship: { type: String, trim: true, default: '' },
    phone: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const patientSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      unique: true,
      sparse: true,
    },
    walkInName: {
      type: String,
      trim: true,
      maxlength: [120, 'Walk-in name cannot exceed 120 characters'],
      default: '',
    },
    walkInPhone: {
      type: String,
      trim: true,
      maxlength: [30, 'Walk-in phone cannot exceed 30 characters'],
      default: '',
    },
    mrn: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true,
      default: () =>
        `HN-PAT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    },
    dateOfBirth: {
      type: Date,
      default: null,
    },
    gender: {
      type: String,
      enum: ['male', 'female', 'other', 'prefer_not_to_say'],
      default: 'prefer_not_to_say',
    },
    bloodGroup: {
      type: String,
      enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'UNKNOWN'],
      default: 'UNKNOWN',
    },
    address: {
      type: String,
      trim: true,
      maxlength: [300, 'Address cannot exceed 300 characters'],
      default: '',
    },
    emergencyContact: {
      type: emergencyContactSchema,
      default: () => ({}),
    },
    allergies: {
      type: [String],
      default: [],
    },
    chronicConditions: {
      type: [String],
      default: [],
    },
    insuranceProvider: {
      type: String,
      trim: true,
      default: '',
    },
    insuranceNumber: {
      type: String,
      trim: true,
      default: '',
    },
    isWalkInOnly: {
      type: Boolean,
      default: false,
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

module.exports = mongoose.model('Patient', patientSchema);
