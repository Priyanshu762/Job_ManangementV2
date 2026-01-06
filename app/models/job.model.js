const mongoose = require("../config/db.config");

const JobSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ["active", "paused", "stopped", "paused_until"],
      default: "active",
    },
    pausedUntil: {
      type: Date,
      default: null,
    },
    // HTTP Request specific fields
    httpConfig: {
      method: {
        type: String,
        enum: ["GET", "POST", "PUT", "PATCH", "DELETE"],
      },
      url: String,
      headers: {
        type: Map,
        of: String,
      },
      data: mongoose.Schema.Types.Mixed,
    },
    // Schedule configuration
    schedule: {
      type: {
        type: String,
        enum: ["cron", "interval", "immediate"],
        required: true,
      },
      pattern: String, // cron pattern (e.g., '*/5 * * * *')
      interval: Number, // interval in milliseconds
    },
    // Retry configuration
    retry: {
      attempts: {
        type: Number,
        default: 3,
      },
      backoff: {
        type: {
          type: String,
          enum: ["fixed", "exponential"],
          default: "exponential",
        },
        delay: {
          type: Number,
          default: 1000,
        },
      },
    },
    // Job options
    priority: {
      type: Number,
      default: 0,
    },
    timeout: {
      type: Number,
      default: 30000, // 30 seconds
    },
    removeOnComplete: {
      type: Boolean,
      default: false,
    },
    removeOnFail: {
      type: Boolean,
      default: false,
    },
    // Metadata
    bullJobId: String, // BullMQ job ID
    lastRunAt: Date,
    lastRunStatus: {
      type: String,
      enum: ["success", "failed", "pending"],
    },
    nextRunAt: Date,
    runCount: {
      type: Number,
      default: 0,
    },
    successCount: {
      type: Number,
      default: 0,
    },
    failCount: {
      type: Number,
      default: 0,
    },
    createdBy: String,
    updatedBy: String,
  },
  { collection: "Jobs" }
);


module.exports.jobEntity = mongoose.cronJobDB.model(
  "JobEntity", 
  JobSchema
);