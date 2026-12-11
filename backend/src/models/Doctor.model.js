const mongoose = require('mongoose');
const crypto = require('crypto');

const doctorSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    employeeId: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true,
      default: () =>
        `HN-DOC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
      index: true,
    },
    specialization: {
      type: String,
      required: [true, 'Specialization is required'],
      trim: true,
      maxlength: [120, 'Specialization cannot exceed 120 characters'],
      index: true,
    },
    qualifications: {
      type: [String],
      default: [],
    },
    licenseNumber: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    yearsOfExperience: {
      type: Number,
      min: 0,
      max: 70,
      default: 0,
    },
    consultationFee: {
      type: Number,
      min: 0,
      default: 0,
    },
    consultationDurationMinutes: {
      type: Number,
      min: 5,
      max: 120,
      default: 15,
    },
    roomNumber: {
      type: String,
      trim: true,
      default: '',
    },
    bio: {
      type: String,
      trim: true,
      maxlength: [1000, 'Bio cannot exceed 1000 characters'],
      default: '',
    },
    isAvailableForBooking: {
      type: Boolean,
      default: true,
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

doctorSchema.index({ department: 1, isAvailableForBooking: 1 });

module.exports = mongoose.model('Doctor', doctorSchema);
