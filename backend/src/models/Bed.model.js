const mongoose = require('mongoose');

const BED_STATUSES = Object.freeze({
  AVAILABLE: 'AVAILABLE',
  OCCUPIED: 'OCCUPIED',
  CLEANING: 'CLEANING',
  MAINTENANCE: 'MAINTENANCE',
  RESERVED: 'RESERVED',
});

const bedSchema = new mongoose.Schema(
  {
    bedNumber: {
      type: String,
      required: [true, 'Bed number is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    wardName: {
      type: String,
      required: [true, 'Ward name is required'],
      trim: true,
      index: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
      index: true,
    },
    bedType: {
      type: String,
      enum: ['GENERAL', 'ICU', 'CCU', 'STEP_DOWN', 'ISOLATION', 'PEDIATRIC'],
      default: 'GENERAL',
      index: true,
    },
    floor: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: Object.values(BED_STATUSES),
      default: BED_STATUSES.AVAILABLE,
      index: true,
    },
    currentAdmission: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admission',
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

bedSchema.index({ department: 1, status: 1 });
bedSchema.index({ wardName: 1, status: 1 });

module.exports = mongoose.model('Bed', bedSchema);
module.exports.BED_STATUSES = BED_STATUSES;
