const db = require("../models");

const Job = db.JobEntity;
const JobHistory = db.JobHistoryEntity;

const { 
  createJobSchemaSV,
  updateJobSchemaSV,
  jobControlSchemaSV 
} = require("../schemaValidator/job.validator");
const {
  addJob,
  removeJob,
  pauseJob,
  resumeJob,
  getJobStats,
  getRepeatableJobs,
} = require("../helper/queue.helper");
const {
  cleanOrphanedRepeatableJobs,
  removeAllRepeatableJobs,
} = require("../utils/cleanOrphanedJobs");

//Create a new job
exports.createJob = async (req, res) => {
  try {
     let validateReqBody = await createJobSchemaSV.validateAsync(
      req.body
    );
    const jobData =validateReqBody;

    // Create job in database
    const job = new Job(jobData);
    await job.save();

    // Add job to queue if status is active
    if (job.status === "active") {
      try {
        const bullJob = await addJob(job);
        job.bullJobId = bullJob.id;
        await job.save();
      } catch (queueError) {
        console.error("Error adding job to queue:", queueError);
        // Delete the job from database if queue addition fails
        await Job.findOneAndDelete({ _id: job._id });
        return res.status(400).json({
          message: "Failed to add job to queue",
        });
      }
    }

    res.status(201).json({
      success: true,
      message: "Job created successfully",
      obj: job,
    });
  } catch (error) {
    res.status(400).json({
      message: error.message,
    });
  }
};


//Get all jobs with pagination and filtering

exports.getAllJobs = async (req, res) => {
  try {
    const {
      status,
      type,
      search,
      limit = 20,
      page = 1,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;

    const query = {};

    if (status) query.status = status;
    if (type) query.type = type;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
      ];
    }

    const skip = (page - 1) * limit;
    const sort = { [sortBy]: sortOrder === "asc" ? 1 : -1 };

    const [jobs, total] = await Promise.all([
      Job.find(query).sort(sort).skip(skip).limit(parseInt(limit)),
      Job.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      list: jobs,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    res.status(400).json({
      message: error.message,
    });
  }
};

//Get job by ID
exports.getJobById = async (req, res) => {
  try {
    const { id } = req.params;

    const job = await Job.findById(id);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job not found",
      });
    }

    res.status(200).json({
      success: true,
      obj: job,
    });
  } catch (error) {
    res.status(400).json({
      message: error.message,
    });
  }
};

//Update job
exports.updateJob = async (req, res) => {
  try {
    const { id } = req.params;
    const validateReqBody = await updateJobSchemaSV.validateAsync(
      req.body
    );
    const updateData = validateReqBody;

    const job = await Job.findOneAndUpdate({ _id: id }, updateData, { new: true });

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job not found",
      });
    }

    // Handle queue updates - sync queue whenever job configuration changes
    const statusChanged = job.status !== updateData.status;
    const scheduleChanged = JSON.stringify(job.schedule) !== JSON.stringify(updateData.schedule);
    const httpConfigChanged = JSON.stringify(job.httpConfig) !== JSON.stringify(updateData.httpConfig);
    const retryChanged = JSON.stringify(job.retry) !== JSON.stringify(updateData.retry);
    const priorityChanged = job.priority !== updateData.priority;
    const timeoutChanged = job.timeout !== updateData.timeout;

    const needsQueueUpdate = statusChanged || scheduleChanged || httpConfigChanged || 
                             retryChanged || priorityChanged || timeoutChanged;

                             
    if (needsQueueUpdate) {
      try {
        // Remove existing job from queue
        console.log('====================================');
        console.log("Nedded");
        console.log('====================================');
        await removeJob(job._id.toString());

        // Re-add job if status is active
        if (job.status === "active") {
          const bullJob = await addJob(job);
          job.bullJobId = bullJob.id;
          await job.save();
        }
      } catch (queueError) {
        console.error("Error updating job in queue:", queueError);
        // Don't fail the update if queue sync fails, just log it
      }
    }

    res.status(200).json({
      success: true,
      message: "Job updated successfully",
      data: job,
    });
  } catch (error) {
    res.status(400).json({
      message: error.message,
    });
  }
};

//Delete job
exports.deleteJob = async (req, res) => {
  try {
    const { id } = req.params;

    const job = await Job.findById(id);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job not found",
      });
    }

    // Remove job from queue
    try {
      await removeJob(job._id.toString());
    } catch (queueError) {
      console.error("Error removing job from queue:", queueError);
    }

    // Delete job from database
    await Job.findOneAndDelete({ _id: id });

    res.status(200).json({
      success: true,
      message: "Job deleted successfully",
    });
  } catch (error) {
    res.status(400).json({
      message: error.message,
    });
  }
};

//Control job (pause, resume, stop)
exports.controlJob = async (req, res) => {
  try {
    const { id } = req.params;
    const validateReqBody = await jobControlSchemaSV.validateAsync(req.body);
    const { action, pausedUntil } = validateReqBody;

    const job = await Job.findById(id);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job not found",
      });
    }

    switch (action) {
      case "pause":
        job.status = "paused";
        job.pausedUntil = null;
        await pauseJob(job._id.toString());
        break;

      case "resume":
        job.status = "active";
        job.pausedUntil = null;
        // Remove and re-add to ensure fresh configuration in queue
        await removeJob(job._id.toString());
        const bullJob = await addJob(job);
        job.bullJobId = bullJob.id;
        break;

      case "stop":
        job.status = "stopped";
        job.pausedUntil = null;
        await removeJob(job._id.toString());
        break;

      case "pause_until":
        job.status = "paused_until";
        job.pausedUntil = new Date(pausedUntil);
        await pauseJob(job._id.toString());
        break;

      default:
        return res.status(400).json({
          success: false,
          message: "Invalid action",
        });
    }

    await job.save();

    res.status(200).json({
      success: true,
      message: `Job ${action === "pause_until" ? "paused until " + pausedUntil : action + "d"} successfully`,
      obj: job,
    });
  }  catch (error) {
    res.status(400).json({
      message: error.message,
    });
  }
};

//Get job history
exports.getJobHistory = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      status,
      startDate,
      endDate,
      limit = 20,
      page = 1,
    } = req.query;

    const query = { jobId: id };

    if (status) query.status = status;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const skip = (page - 1) * limit;

    const [history, total] = await Promise.all([
      JobHistory.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      JobHistory.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      data: history,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / limit),
      },
    });
  }  catch (error) {
    res.status(400).json({
      message: error.message,
    });
  }
};

//Get job statistics
exports.getJobStatistics = async (req, res) => {
  try {
    const { id } = req.params;

    const job = await Job.findById(id);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job not found",
      });
    }

    // Get recent history stats
    const [recentHistory, totalHistory] = await Promise.all([
      JobHistory.find({ jobId: id })
        .sort({ createdAt: -1 })
        .limit(10),
      JobHistory.aggregate([
        { $match: { jobId: job._id } },
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
            avgDuration: { $avg: "$duration" },
          },
        },
      ]),
    ]);

    const stats = {
      jobId: job._id,
      jobName: job.name,
      status: job.status,
      runCount: job.runCount,
      successCount: job.successCount,
      failCount: job.failCount,
      successRate:
        job.runCount > 0
          ? ((job.successCount / job.runCount) * 100).toFixed(2)
          : 0,
      lastRunAt: job.lastRunAt,
      lastRunStatus: job.lastRunStatus,
      nextRunAt: job.nextRunAt,
      historyStats: totalHistory,
      recentRuns: recentHistory,
    };

    res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    console.error("Error fetching job statistics:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch job statistics",
      error: error.message,
    });
  }
};

//Get overall queue statistics
exports.getQueueStats = async (req, res) => {
  try {
    const [queueStats, jobCounts, repeatableJobs] = await Promise.all([
      getJobStats(),
      Job.aggregate([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
      ]),
      getRepeatableJobs(),
    ]);

    res.status(200).json({
      success: true,
      obj: {
        queue: queueStats,
        jobs: jobCounts,
        repeatableJobsCount: repeatableJobs.length,
      },
    });
  } catch (error) {
    console.error("Error fetching queue stats:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch queue statistics",
      error: error.message,
    });
  }
};

//Run job immediately (manual trigger)
exports.runJobNow = async (req, res) => {
  try {
    const { id } = req.params;

    const job = await Job.findById(id);
    console.log("This is the job", job);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Job not found",
      });
    }

    // Add job to queue as immediate one-time job
    const bullJob = await addJob({
      ...job.toObject(),
      schedule: { type: "immediate" },
    });

    res.status(200).json({
      success: true,
      message: "Job queued for immediate execution",
      data: {
        jobId: job._id,
        bullJobId: bullJob.id,
      },
    });
  } catch (error) {
    console.error("Error running job:", error);
    res.status(500).json({
      success: false,
      message: "Failed to run job",
      error: error.message,
    });
  }
};

//Clean orphaned repeatable jobs from Redis
exports.cleanOrphanedJobs = async (req, res) => {
  try {
    const result = await cleanOrphanedRepeatableJobs();
    
    res.status(200).json({
      success: true,
      message: "Orphaned jobs cleanup completed",
      data: result,
    });
  } catch (error) {
    console.error("Error cleaning orphaned jobs:", error);
    res.status(500).json({
      success: false,
      message: "Failed to clean orphaned jobs",
      error: error.message,
    });
  }
};

//Remove all repeatable jobs from Redis (emergency cleanup)
exports.removeAllRepeatableJobs = async (req, res) => {
  try {
    const result = await removeAllRepeatableJobs();
    
    res.status(200).json({
      success: true,
      message: "All repeatable jobs removed from Redis",
      data: result,
    });
  } catch (error) {
    console.error("Error removing all repeatable jobs:", error);
    res.status(500).json({
      success: false,
      message: "Failed to remove all repeatable jobs",
      error: error.message,
    });
  }
};
