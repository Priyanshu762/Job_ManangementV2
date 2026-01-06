const db = require("../models");

const Job = db.JobEntity;

console.log("[Job Initializer] Job model:", Job);
console.log("[Job Initializer] db object keys:", Object.keys(db));

const { addJob } = require("../helper/queue.helper");

/**
 * Initialize all active jobs on server startup
 * This ensures jobs continue running after server restart
 */
exports.initializeJobs = async () => {
  try {
    console.log("[Job Initializer] Loading active jobs...");

    // Find all active jobs and paused_until jobs that should be active
    const jobs = await Job.find({
      $or: [
        { status: "active" },
        {
          status: "paused_until",
          pausedUntil: { $lte: new Date() },
        },
      ],
    });

    console.log(`[Job Initializer] Found ${jobs.length} jobs to initialize`);

    for (const job of jobs) {
      try {
        // If job was paused_until and time has passed, make it active
        if (job.status === "paused_until" && job.pausedUntil <= new Date()) {
          job.status = "active";
          job.pausedUntil = null;
          await job.save();
        }

        // Add job to queue
        const bullJob = await addJob(job);
        job.bullJobId = bullJob.id;
        await job.save();

        console.log(`[Job Initializer] ✓ Initialized job: ${job.name}`);
      } catch (error) {
        console.error(
          `[Job Initializer] ✗ Failed to initialize job: ${job.name}`,
          error.message
        );
      }
    }

    console.log("[Job Initializer] Job initialization complete");
  } catch (error) {
    console.error("[Job Initializer] Error initializing jobs:", error);
  }
};
