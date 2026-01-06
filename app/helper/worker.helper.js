const { Worker } = require("bullmq");
const axios = require("axios");
const cronParser = require("cron-parser");
const redisConnection = require("../config/redis.config");
const db = require("../models/index");
const Job = db.JobEntity;
const JobHistory = db.JobHistoryEntity;

/**
 * Process HTTP request job
 */
async function processHttpRequest(jobData, historyId) {
  const { httpConfig } = jobData;
  const startTime = Date.now();

  try {
    const config = {
      url: httpConfig.url,
      method: httpConfig.method,
      headers: httpConfig.headers || {},
      timeout: jobData.timeout || 30000,
    };

    // Add data for POST, PUT, PATCH
    if (["POST", "PUT", "PATCH"].includes(httpConfig.method.toUpperCase())) {
      config.data = httpConfig.data;
    }
    // Add params for GET
    else if (httpConfig.method.toUpperCase() === "GET" && httpConfig.data) {
      config.params = httpConfig.data;
    }

    console.log(`[Worker] Executing HTTP ${httpConfig.method} ${httpConfig.url}`);

    const response = await axios(config);
    const duration = Date.now() - startTime;

    // Update job history with success
    await JobHistory.findByIdAndUpdate(historyId, {
      status: "success",
      completedAt: new Date(),
      duration,
      response: {
        status: response.status,
        statusText: response.statusText,
        data: response.data,
        headers: response.headers,
      },
      $push: {
        logs: {
          level: "info",
          message: `Request completed successfully in ${duration}ms`,
        },
      },
    });

    return {
      success: true,
      response: response.data,
    };
  } catch (error) {
    const duration = Date.now() - startTime;

    // Update job history with error
    await JobHistory.findByIdAndUpdate(historyId, {
      status: "failed",
      completedAt: new Date(),
      duration,
      error: {
        message: error.message,
        stack: error.stack,
        code: error.code,
      },
      response: error.response
        ? {
            status: error.response.status,
            statusText: error.response.statusText,
            data: error.response.data,
            headers: error.response.headers,
          }
        : null,
      $push: {
        logs: {
          level: "error",
          message: `Request failed: ${error.message}`,
        },
      },
    });

    throw error;
  }
}

/**
 * Worker processor function
 */
async function processJob(job) {
  console.log(`[Worker] Processing job: ${job.name} (ID: ${job.data.jobId})`);

  try {
    // Fetch job details from database
    const jobDoc = await Job.findById(job.data.jobId);
    if (!jobDoc) {
      console.error(`[Worker] Job not found in database: ${job.data.jobId}`);
      throw new Error("Job not found in database");
    }

    // Check if job is paused or stopped
    if (jobDoc.status === "paused" || jobDoc.status === "stopped") {
      console.log(`[Worker] Job is ${jobDoc.status}, skipping execution`);
      return { skipped: true, reason: jobDoc.status };
    }

    // Check if job is paused until a specific date
    if (
      jobDoc.status === "paused_until" &&
      jobDoc.pausedUntil &&
      new Date() < jobDoc.pausedUntil
    ) {
      console.log(
        `[Worker] Job is paused until ${jobDoc.pausedUntil}, skipping execution`
      );
      return {
        skipped: true,
        reason: `paused_until ${jobDoc.pausedUntil}`,
      };
    }

    // If paused_until date has passed, resume the job
    if (
      jobDoc.status === "paused_until" &&
      jobDoc.pausedUntil &&
      new Date() >= jobDoc.pausedUntil
    ) {
      await Job.findByIdAndUpdate(jobDoc._id, {
        status: "active",
        pausedUntil: null,
      });
    }

    // Create job history entry
    const historyEntry = new JobHistory({
      jobId: jobDoc._id,
      bullJobId: job.id,
      jobName: jobDoc.name,
      status: "running",
      startedAt: new Date(),
      attemptNumber: job.attemptsMade + 1,
      request: jobDoc.httpConfig ? jobDoc.httpConfig : null,
      logs: [
        {
          level: "info",
          message: "Job execution started",
        },
      ],
    });
    await historyEntry.save();

    let result;

    // Process based on job type - default to http_request if httpConfig exists
    if (jobDoc.httpConfig) {
      result = await processHttpRequest(jobDoc, historyEntry._id);
    } else {
      // Custom job type - extend as needed
      throw new Error(`Unsupported job type: job has no httpConfig`);
    }

    // Calculate next run time based on schedule type
    let nextRunAt = null;
    if (jobDoc.schedule?.type === "cron" && jobDoc.schedule?.pattern) {
      try {
        const interval = cronParser.parseExpression(jobDoc.schedule.pattern);
        nextRunAt = interval.next().toDate();
      } catch (err) {
        console.error("[Worker] Error calculating next cron run:", err.message);
      }
    } else if (jobDoc.schedule?.type === "interval" && jobDoc.schedule?.interval) {
      nextRunAt = new Date(Date.now() + jobDoc.schedule.interval);
    }

    // Update job metadata
    await Job.findOneAndUpdate({ _id: jobDoc._id }, {
      lastRunAt: new Date(),
      lastRunStatus: "success",
      $inc: {
        runCount: 1,
        successCount: 1,
      },
      nextRunAt: nextRunAt,
    });

    console.log(`[Worker] Job completed successfully: ${job.name}`);
    return result;
  } catch (error) {
    console.error(`[Worker] Job failed: ${job.name}`, error.message);

    // Update job metadata with failure
    if (job.data.jobId) {
      await Job.findOneAndUpdate({ _id: job.data.jobId }, {
        lastRunAt: new Date(),
        lastRunStatus: "failed",
        $inc: {
          runCount: 1,
          failCount: 1,
        },
      });
    }

    throw error;
  }
}

// Create worker instance
const worker = new Worker("jobs-queue", processJob, {
  connection: redisConnection,
  concurrency: 5, // Process up to 5 jobs concurrently
  limiter: {
    max: 10, // Maximum 10 jobs
    duration: 1000, // per 1 second
  },
});

// Worker event handlers
worker.on("completed", (job, returnvalue) => {
  console.log("returnvalue",returnvalue);
  
  console.log(`[Worker] Job completed: ${job.name} (ID: ${job.id})`);
});

worker.on("failed", (job, err) => {
  console.error(`[Worker] Job failed: ${job?.name} (ID: ${job?.id})`, err.message);
});

worker.on("error", (err) => {
  console.error("[Worker] Worker error:", err);
});

worker.on("active", (job) => {
  console.log(`[Worker] Job active: ${job.name} (ID: ${job.id})`);
});

// Graceful shutdown
process.on("SIGINT", async () => {
  console.log("[Worker] Shutting down worker gracefully...");
  await worker.close();
  process.exit(0);
});

module.exports = worker;
