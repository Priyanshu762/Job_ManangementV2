/**
 * Cleanup utility to remove orphaned repeatable jobs from Redis
 * that no longer exist in MongoDB
 */

const { getQueue } = require("../helper/queue.helper");
const JobModel = require("../models/job.model");

/**
 * Clean orphaned repeatable jobs from Redis that don't exist in MongoDB
 * or are not in active/paused status
 */
exports.cleanOrphanedRepeatableJobs = async () => {
  try {
    console.log("[Cleanup] Starting orphaned repeatable jobs cleanup...");
    const jobQueue = getQueue();
    
    // Get all repeatable jobs from Redis
    const repeatableJobs = await jobQueue.getRepeatableJobs();
    console.log(`[Cleanup] Found ${repeatableJobs.length} repeatable jobs in Redis`);

    let removedCount = 0;
    let errorCount = 0;

    for (const repeatableJob of repeatableJobs) {
      try {
        // Extract job ID from repeatable job metadata
        // BullMQ repeatable jobs may have the jobId in the `id` field if we set it
        const jobId = repeatableJob.id;
        
        if (!jobId) {
          console.log(`[Cleanup] Skipping repeatable job with no id: ${repeatableJob.key}`);
          continue;
        }

        // Check if job exists in MongoDB and is active/paused
        const jobDoc = await JobModel.findById(jobId).lean();
        
        if (!jobDoc) {
          // Job doesn't exist in DB - remove it
          console.log(`[Cleanup] Removing orphaned repeatable job: ${repeatableJob.name} (ID: ${jobId})`);
          await jobQueue.removeRepeatableByKey(repeatableJob.key);
          removedCount++;
        } else if (jobDoc.status !== "active" && jobDoc.status !== "paused") {
          // Job exists but is stopped/completed - remove repeatable
          console.log(`[Cleanup] Removing repeatable for ${jobDoc.status} job: ${repeatableJob.name} (ID: ${jobId})`);
          await jobQueue.removeRepeatableByKey(repeatableJob.key);
          removedCount++;
        } else {
          console.log(`[Cleanup] Keeping valid repeatable job: ${repeatableJob.name} (ID: ${jobId}, status: ${jobDoc.status})`);
        }
      } catch (err) {
        errorCount++;
        console.error(`[Cleanup] Error processing repeatable job ${repeatableJob.key}:`, err.message);
      }
    }

    console.log(`[Cleanup] Cleanup complete. Removed: ${removedCount}, Errors: ${errorCount}, Remaining: ${repeatableJobs.length - removedCount}`);
    
    return {
      total: repeatableJobs.length,
      removed: removedCount,
      errors: errorCount,
      remaining: repeatableJobs.length - removedCount
    };
  } catch (error) {
    console.error("[Cleanup] Error during orphaned jobs cleanup:", error);
    throw error;
  }
};

/**
 * Remove all repeatable jobs from Redis (nuclear option for debugging)
 */
exports.removeAllRepeatableJobs = async () => {
  try {
    console.log("[Cleanup] Removing ALL repeatable jobs from Redis...");
    const jobQueue = getQueue();
    const repeatableJobs = await jobQueue.getRepeatableJobs();
    
    let removed = 0;
    for (const repeatableJob of repeatableJobs) {
      try {
        await jobQueue.removeRepeatableByKey(repeatableJob.key);
        removed++;
      } catch (err) {
        console.error(`[Cleanup] Failed to remove ${repeatableJob.key}:`, err.message);
      }
    }
    
    console.log(`[Cleanup] Removed ${removed} repeatable jobs`);
    return { removed };
  } catch (error) {
    console.error("[Cleanup] Error removing all repeatable jobs:", error);
    throw error;
  }
};
