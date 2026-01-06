const { Queue } = require("bullmq");
const redisConnection = require("../config/redis.config");
const db = require("../models/index");
const Job = db.JobEntity;

// Create a single queue for all jobs
const jobQueue = new Queue("jobs-queue", {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 1000,
    },
    removeOnComplete: {
      age: 86400, // Keep completed jobs for 24 hours
      count: 1000, // Keep last 1000 completed jobs
    },
    removeOnFail: {
      age: 604800, // Keep failed jobs for 7 days
    },
  },
});

jobQueue.on("error", (err) => {
  console.error("Queue error:", err);
});


exports.addJob = async (jobData) => {
  const { schedule, retry, priority, timeout, removeOnComplete, removeOnFail } =
    jobData;

  const jobOptions = {
    jobId: jobData._id.toString(),
    priority: priority || 0,
    attempts: retry?.attempts || 3,
    backoff: {
      type: retry?.backoff?.type || "exponential",
      delay: retry?.backoff?.delay || 1000,
    },
    timeout: timeout || 30000,
    removeOnComplete: removeOnComplete
      ? true
      : { age: 86400, count: 1000 },
    removeOnFail: removeOnFail ? true : { age: 604800 },
  };

  // Handle different schedule types
  if (schedule.type === "cron") {
    // Add repeatable job with cron pattern. Provide jobId so we can remove it later.
    return await jobQueue.add(
      jobData.name,
      {
        jobId: jobData._id.toString(),
        httpConfig: jobData.httpConfig,
      },
      {
        ...jobOptions,
        repeat: {
          // BullMQ expects `cron` for cron expressions
          cron: schedule.pattern,
          jobId: jobData._id.toString(),
        },
      }
    );
  } else if (schedule.type === "interval") {
    // Add repeatable job with interval (every)
    return await jobQueue.add(
      jobData.name,
      {
        jobId: jobData._id.toString(),
        httpConfig: jobData.httpConfig,
      },
      {
        ...jobOptions,
        repeat: {
          every: schedule.interval,
          jobId: jobData._id.toString(),
        },
      }
    );
  } else if (schedule.type === "immediate") {
    // Add one-time immediate job
    return await jobQueue.add(
      jobData.name,
      {
        jobId: jobData._id.toString(),
        httpConfig: jobData.httpConfig,
      },
      jobOptions
    );
  }
};


exports.removeJob = async (jobId) => {
  try {
    console.log(`[Queue] Removing job: ${jobId}`);
    
    // First: Get job from DB to know its name and schedule
    const jobDoc = await Job.findById(jobId).lean();
    if (!jobDoc) {
      console.log(`[Queue] Job ${jobId} not found in DB, skipping removal`);
      return;
    }

    let removedCount = 0;

    // For repeatable jobs, use the EXACT same options we used when adding
    if (jobDoc.schedule && (jobDoc.schedule.type === "cron" || jobDoc.schedule.type === "interval")) {
      const name = jobDoc.name;
      const repeatOpts = { jobId: jobId };

      if (jobDoc.schedule.type === "cron") {
        repeatOpts.cron = jobDoc.schedule.pattern;
      } else if (jobDoc.schedule.type === "interval") {
        repeatOpts.every = jobDoc.schedule.interval;
      }

      try {
        console.log(`[Queue] Removing repeatable job "${name}" with options:`, repeatOpts);
        const removed = await jobQueue.removeRepeatable(name, repeatOpts);
        if (removed) {
          removedCount++;
          console.log(`[Queue] ✓ Successfully removed repeatable job: ${name}`);
        } else {
          console.log(`[Queue] ⚠ removeRepeatable returned false for: ${name}`);
        }
      } catch (err) {
        console.error(`[Queue] ✗ Failed to remove repeatable "${name}":`, err.message);
      }
    }

    // Also scan all repeatable jobs and remove any that match this jobId (backup method)
    try {
      const repeatableJobs = await jobQueue.getRepeatableJobs();
      console.log(`[Queue] Scanning ${repeatableJobs.length} repeatable jobs for jobId: ${jobId}`);
      
      for (const repeatableJob of repeatableJobs) {
        // Check if the repeatable job's name or key contains our jobId
        const matchesId = repeatableJob.id === jobId;
        const matchesKey = repeatableJob.key && repeatableJob.key.includes(jobId);
        const matchesName = repeatableJob.name && jobDoc && repeatableJob.name === jobDoc.name;
        
        if (matchesId || matchesKey || matchesName) {
          try {
            console.log(`[Queue] Removing repeatable by key: ${repeatableJob.key} (matched by ${matchesId ? 'id' : matchesKey ? 'key' : 'name'})`);
            await jobQueue.removeRepeatableByKey(repeatableJob.key);
            removedCount++;
            console.log(`[Queue] ✓ Removed repeatable job by key: ${repeatableJob.key}`);
          } catch (err) {
            console.error(`[  ] ✗ Failed to remove by key ${repeatableJob.key}:`, err.message);
          }
        }
      }
    } catch (err) {
      console.error("[Queue] Error scanning repeatable jobs:", err.message);
    }

    // Remove waiting/delayed/active job instances (one-time jobs or pending repeatable instances)
    try {
      const job = await jobQueue.getJob(jobId);
      if (job) {
        await job.remove();
        console.log(`[Queue] ✓ Removed job instance: ${jobId}`);
      }
    } catch (err) {
      // Job might not exist, that's ok
    }

    console.log(`[Queue] Job removal complete. Removed ${removedCount} repeatable job(s) for: ${jobId}`);
  } catch (error) {
    console.error("[Queue] Error removing job from queue:", error);
    throw error;
  }
};


exports.pauseJob = async (jobId) => {
  try {
    console.log(`[Queue] Pausing job: ${jobId}`);
    
    // For pausing, we use the same removal logic as removeJob
    // since BullMQ doesn't have a native "pause repeatable" - we remove and re-add when resuming
    await exports.removeJob(jobId);
    
    console.log(`[Queue] Job paused successfully: ${jobId}`);
  } catch (error) {
    console.error("[Queue] Error pausing job:", error);
    throw error;
  }
};


exports.resumeJob = async (jobData) => {
  try {
    // Re-add the job to the queue
    return await exports.addJob(jobData);
  } catch (error) {
    console.error("Error resuming job:", error);
    throw error;
  }
};


exports.getJobStats = async () => {
  try {
    const [waiting, active, completed, failed, delayed] = await Promise.all([
      jobQueue.getWaitingCount(),
      jobQueue.getActiveCount(),
      jobQueue.getCompletedCount(),
      jobQueue.getFailedCount(),
      jobQueue.getDelayedCount(),
    ]);

    return {
      waiting,
      active,
      completed,
      failed,
      delayed,
    };
  } catch (error) {
    console.error("Error getting job stats:", error);
    throw error;
  }
};


exports.getRepeatableJobs = async () => {
  try {
    return await jobQueue.getRepeatableJobs();
  } catch (error) {
    console.error("Error getting repeatable jobs:", error);
    throw error;
  }
};

exports.cleanQueue = async (grace = 86400000, status = "completed") => {
  try {
    await jobQueue.clean(grace, 1000, status);
  } catch (error) {
    console.error("Error cleaning queue:", error);
    throw error;
  }
};

exports.jobQueue = jobQueue;
exports.getQueue = () => jobQueue;
