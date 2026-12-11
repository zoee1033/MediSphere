const mongoose = require('mongoose');
const env = require('../config/env');

const systemSettingsSchema = new mongoose.Schema(
  {
    singletonKey: {
      type: String,
      default: 'HOSPITAL_NEXUS_DEFAULT',
      unique: true,
    },
    hospitalName: {
      type: String,
      trim: true,
      default: 'MediSphere Medical Center',
    },
    appointmentCancelWindowHours: {
      type: Number,
      min: 0,
      max: 168,
      default: env.appointmentCancelWindowHours,
    },
    appointmentRescheduleWindowHours: {
      type: Number,
      min: 0,
      max: 168,
      default: env.appointmentRescheduleWindowHours,
    },
    defaultConsultationDurationMin: {
      type: Number,
      min: 5,
      max: 120,
      default: env.defaultConsultationDurationMin,
    },
    bedOccupancyAlertThresholdPercent: {
      type: Number,
      min: 50,
      max: 99,
      default: 85,
    },
    queueWaitAlertMinutes: {
      type: Number,
      min: 10,
      max: 240,
      default: 45,
    },
    enableWalkInIntake: {
      type: Boolean,
      default: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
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

module.exports = mongoose.model('SystemSettings', systemSettingsSchema);
