const mongoose = require('mongoose');
const crypto = require('crypto');

const staffSchema = new mongoose.Schema(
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
        `HN-STF-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
      index: true,
    },
    designation: {
      type: String,
      trim: true,
      maxlength: [120, 'Designation cannot exceed 120 characters'],
      default: '',
    },
    registrationNumber: {
      type: String,
      trim: true,
      uppercase: true,
      unique: true,
      sparse: true,
    },
    qualifications: {
      type: [String],
      default: [],
    },
    yearsOfExperience: {
      type: Number,
      min: 0,
      max: 70,
      default: 0,
    },
    assignedWard: {
      type: String,
      trim: true,
      default: '',
    },
    shiftPreference: {
      type: String,
      enum: ['MORNING', 'EVENING', 'NIGHT', 'ROTATIONAL'],
      default: 'ROTATIONAL',
    },
    employmentStatus: {
      type: String,
      enum: ['ACTIVE', 'ON_LEAVE', 'INACTIVE'],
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

staffSchema.index({ department: 1, employmentStatus: 1 });

module.exports = mongoose.model('Staff', staffSchema);
