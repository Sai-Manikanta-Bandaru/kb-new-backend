import mongoose from 'mongoose';

const screenContentSchema = new mongoose.Schema(
  {
    screenId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Screen',
      required: true,
      index: true,
    },
    contentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Content',
      required: true,
      index: true,
    },
    displayOrder: {
      type: Number,
      default: 1,
    },
    publishStatus: {
      type: String,
      enum: ['draft', 'published'],
      default: 'published',
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
    // Future-Ready Extensibility Fields
    schedule: {
      startDate: { type: Date, default: null },
      endDate: { type: Date, default: null },
      startTime: { type: String, default: null },
      endTime: { type: String, default: null },
      daysOfWeek: [{ type: Number }],
    },
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Campaign',
      default: null,
    },
    expiryDate: {
      type: Date,
      default: null,
    },
    isEmergencyOverride: {
      type: Boolean,
      default: false,
    },
    priority: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Compound Index on { screenId: 1, contentId: 1 } - unique per screen-content pair
screenContentSchema.index({ screenId: 1, contentId: 1 }, { unique: true });

const ScreenContent = mongoose.model('ScreenContent', screenContentSchema);

export default ScreenContent;
