const mongoose = require('mongoose');

const operationalRecommendationSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      enum: ['BED_CAPACITY', 'STAFFING', 'QUEUE_FLOW', 'OT_SCHEDULING'],
      required: true,
    },
    priority: {
      type: String,
      enum: ['HIGH', 'MEDIUM', 'LOW'],
      default: 'MEDIUM',
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    rationale: {
      type: String,
      required: true,
      trim: true,
      maxlength: 800,
    },
    suggestedAction: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    engineVersion: {
      type: String,
      default: 'RULE_BASED_OPT_V1',
    },
    requiresHumanReview: {
      type: Boolean,
      default: true,
      immutable: true,
    },
    status: {
      type: String,
      enum: ['PENDING_REVIEW', 'APPROVED', 'REJECTED'],
      default: 'PENDING_REVIEW',
      index: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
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

operationalRecommendationSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model(
  'OperationalRecommendation',
  operationalRecommendationSchema
);
