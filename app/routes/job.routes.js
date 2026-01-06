const express = require("express");
const router = express.Router();
const jobController = require("../controllers/job.controller");
const {
  createJobSchema,
  updateJobSchema,
  jobControlSchema,
  jobHistoryQuerySchema,
  jobListQuerySchema,
} = require("../schemaValidator/job.validator");

// Create a new job
router.post(
  "/",
  jobController.createJob
);

// Get all jobs with optional filters
router.get(
  "/",
  jobController.getAllJobs
);


// Get queue statistics
router.get("/stats", jobController.getQueueStats);

// Get job by ID
router.get("/:id", jobController.getJobById);

// Update job by ID
router.put(
  "/:id",
  jobController.updateJob
);

// Delete job by ID
router.delete("/:id", jobController.deleteJob);


// Control job (pause, resume, stop)
router.post(
  "/:id/control",
  jobController.controlJob
);


// Run job immediately
router.post("/:id/run", jobController.runJobNow);

// Get job history by job ID
router.get(
  "/:id/history",
  jobController.getJobHistory
);


// Get job statistics by job ID
router.get("/:id/statistics", jobController.getJobStatistics);

// Clean up orphaned jobs
router.post("/cleanup_orphaned", jobController.cleanOrphanedJobs);

// Remove all repeatable jobs from Redis
router.post("/cleanup_all_repeatable", jobController.removeAllRepeatableJobs);

module.exports = router;
