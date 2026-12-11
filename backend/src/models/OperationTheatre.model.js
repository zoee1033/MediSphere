const mongoose = require('mongoose');

const surgerySlotSchema = new mongoose.Schema(
  {
    procedureName: { type: String, required: true, trim: true, maxlength: 200 },
    surgeon: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
    },
    scheduledDate: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'scheduledDate must be YYYY-MM-DD'],
    },
    startTime: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'startTime must be HH:mm'],
    },
    endTime: {
      type: String,
      required: true,
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, 'endTime must be HH:mm'],
    },
    status: {
      type: String,
      enum: ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
      default: 'SCHEDULED',
    },
  },
  { timestamps: true }
);

const operationTheatreSchema = new mongoose.Schema(
  {
    theatreCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    floor: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['AVAILABLE', 'IN_SURGERY', 'CLEANING', 'MAINTENANCE'],
      default: 'AVAILABLE',
      index: true,
    },
    activeProcedureName: {
      type: String,
      trim: true,
      default: '',
    },
    scheduledSurgeries: {
      type: [surgerySlotSchema],
      default: [],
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

module.exports = mongoose.model('OperationTheatre', operationTheatreSchema);
