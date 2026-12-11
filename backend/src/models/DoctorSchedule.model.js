const mongoose = require('mongoose');

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const weeklySlotSchema = new mongoose.Schema(
  {
    dayOfWeek: {
      type: Number,
      required: true,
      min: 0, // 0 = Sunday
      max: 6, // 6 = Saturday
    },
    isWorking: {
      type: Boolean,
      default: true,
    },
    startTime: {
      type: String,
      match: [TIME_REGEX, 'startTime must be HH:mm'],
      default: '09:00',
    },
    endTime: {
      type: String,
      match: [TIME_REGEX, 'endTime must be HH:mm'],
      default: '17:00',
    },
    breakStart: {
      type: String,
      match: [TIME_REGEX, 'breakStart must be HH:mm'],
      default: '13:00',
    },
    breakEnd: {
      type: String,
      match: [TIME_REGEX, 'breakEnd must be HH:mm'],
      default: '14:00',
    },
    slotDurationMinutes: {
      type: Number,
      min: 5,
      max: 120,
      default: 15,
    },
  },
  { _id: false }
);

const dateOverrideSchema = new mongoose.Schema(
  {
    date: {
      type: String,
      required: true,
      match: [DATE_REGEX, 'date must be YYYY-MM-DD'],
    },
    isAvailable: {
      type: Boolean,
      default: false,
    },
    startTime: {
      type: String,
      match: [TIME_REGEX, 'startTime must be HH:mm'],
      default: '09:00',
    },
    endTime: {
      type: String,
      match: [TIME_REGEX, 'endTime must be HH:mm'],
      default: '17:00',
    },
    slotDurationMinutes: {
      type: Number,
      min: 5,
      max: 120,
      default: 15,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
  },
  { _id: false }
);

const doctorScheduleSchema = new mongoose.Schema(
  {
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
      unique: true,
    },
    weeklySlots: {
      type: [weeklySlotSchema],
      default: () => [
        { dayOfWeek: 0, isWorking: false },
        { dayOfWeek: 1, isWorking: true, startTime: '09:00', endTime: '17:00', breakStart: '13:00', breakEnd: '14:00', slotDurationMinutes: 15 },
        { dayOfWeek: 2, isWorking: true, startTime: '09:00', endTime: '17:00', breakStart: '13:00', breakEnd: '14:00', slotDurationMinutes: 15 },
        { dayOfWeek: 3, isWorking: true, startTime: '09:00', endTime: '17:00', breakStart: '13:00', breakEnd: '14:00', slotDurationMinutes: 15 },
        { dayOfWeek: 4, isWorking: true, startTime: '09:00', endTime: '17:00', breakStart: '13:00', breakEnd: '14:00', slotDurationMinutes: 15 },
        { dayOfWeek: 5, isWorking: true, startTime: '09:00', endTime: '17:00', breakStart: '13:00', breakEnd: '14:00', slotDurationMinutes: 15 },
        { dayOfWeek: 6, isWorking: false },
      ],
    },
    dateOverrides: {
      type: [dateOverrideSchema],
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

module.exports = mongoose.model('DoctorSchedule', doctorScheduleSchema);
