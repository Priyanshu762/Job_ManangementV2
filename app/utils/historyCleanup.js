const JobHistory = require("../models/jobHistory.model");

/**
 * Clean up old job history records
 * @param {number} daysToKeep - Number of days to keep history (default: 30)
 */
exports.cleanupOldHistory = async (daysToKeep = 30) => {
  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    const result = await JobHistory.deleteMany({
      createdAt: { $lt: cutoffDate },
    });

    console.log(
      `[History Cleanup] Deleted ${result.deletedCount} old history records (older than ${daysToKeep} days)`
    );

    return result.deletedCount;
  } catch (error) {
    console.error("[History Cleanup] Error cleaning up old history:", error);
    throw error;
  }
};

/**
 * Clean up history for completed jobs beyond retention limit
 * @param {string} jobId - Job ID to clean
 * @param {number} keepCount - Number of latest records to keep (default: 100)
 */
exports.cleanupJobHistory = async (jobId, keepCount = 100) => {
  try {
    // Get all history for this job, sorted by newest first
    const allHistory = await JobHistory.find({ jobId })
      .sort({ createdAt: -1 })
      .select("_id");

    if (allHistory.length <= keepCount) {
      console.log(
        `[History Cleanup] Job ${jobId} has ${allHistory.length} records, no cleanup needed`
      );
      return 0;
    }

    // Get IDs to delete (everything beyond keepCount)
    const idsToDelete = allHistory.slice(keepCount).map((h) => h._id);

    const result = await JobHistory.deleteMany({
      _id: { $in: idsToDelete },
    });

    console.log(
      `[History Cleanup] Deleted ${result.deletedCount} old history records for job ${jobId}`
    );

    return result.deletedCount;
  } catch (error) {
    console.error(`[History Cleanup] Error cleaning up job ${jobId} history:`, error);
    throw error;
  }
};

/**
 * Get history statistics
 */
exports.getHistoryStats = async () => {
  try {
    const stats = await JobHistory.aggregate([
      {
        $group: {
          _id: null,
          totalRecords: { $sum: 1 },
          oldestRecord: { $min: "$createdAt" },
          newestRecord: { $max: "$createdAt" },
          totalSize: { $sum: { $bsonSize: "$$ROOT" } },
        },
      },
    ]);

    return stats[0] || {
      totalRecords: 0,
      oldestRecord: null,
      newestRecord: null,
      totalSize: 0,
    };
  } catch (error) {
    console.error("[History Cleanup] Error getting history stats:", error);
    throw error;
  }
};
