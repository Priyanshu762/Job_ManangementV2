const mongoose = require("../config/db.config");

const JobHistorySchema = new mongoose.Schema(
  {
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Job",
      required: true,
      index: true,
    },
    bullJobId: {
      type: String,
      index: true,
    },
    jobName: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "running", "success", "failed", "timeout"],
      required: true,
      index: true,
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    completedAt: Date,
    duration: Number, // in milliseconds
    attemptNumber: {
      type: Number,
      default: 1,
    },
    // Request details (for http_request type jobs)
    request: {
      method: String,
      url: String,
      headers: mongoose.Schema.Types.Mixed,
      data: mongoose.Schema.Types.Mixed,
    },
    // Response details
    response: {
      status: Number,
      statusText: String,
      data: mongoose.Schema.Types.Mixed,
      headers: mongoose.Schema.Types.Mixed,
    },
    // Error details
    error: {
      message: String,
      stack: String,
      code: String,
    },
    // Logs
    logs: [
      {
        timestamp: {
          type: Date,
          default: Date.now,
        },
        level: {
          type: String,
          enum: ["info", "warn", "error", "debug"],
          default: "info",
        },
        message: String,
      },
    ],
    metadata: mongoose.Schema.Types.Mixed,
  },
  {collection: "JobHistories" }
);




module.exports.jobHistoryEntity = mongoose.cronJobDB.model(
  "JobHistoryEntity", 
  JobHistorySchema
);