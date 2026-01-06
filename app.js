const expess = require("express");
const morgan = require("morgan");
const app = expess();
const bodyParser = require("body-parser");

// Initialize database connection
require("./app/config/db.config");

// Initialize Redis connection
require("./app/config/redis.config");

// Initialize worker (background job processor)
require("./app/helper/worker.helper");

const PORT = process.env.PORT || 3400;
app.use(morgan("dev"));



// Parser Settings
app.use(bodyParser.urlencoded({ extended: false })); //false for queryString and true for qs library
app.use(bodyParser.json());

app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header(
    "Access-Control-Allow-Headers",
    "Origin,X-Requested-With,Content-Type,schoolDocId,userDocId,Accept, Tenantid, Authorization"
  );
  if (req.method === "OPTIONS") {
    res.header("Access-Control-Allow-Methods", "POST,PUT,GET,DELETE,PATCH");
    return res.status(200).json({});
  }
  next();
});

app.get("/", (req, res) => {
  res.json({ message: "Welcome to Ekalsutra Cron Backend Service." });
});


// Routes
const jobRoutes = require("./app/routes/job.routes");
app.use("/api/jobs", jobRoutes);


// Test Route
const testRoutes = require("./app/routes/test.routes.js");
app.use("/api/test", testRoutes);

// Error handling middleware
const { notFound, errorHandler } = require("./app/middleware/error.middleware");

// All request have to pass through this middleware
app.use((req, res, next) => {
  const error = new Error("Not Found");
  error.status = 404;
  next(error);
});



// Another Middleware for handling other kind of errors
app.use((error, req, res, next) => {
  res.status(error.status || 500);
  console.log("error from app.js ", error);
  res.json({
    from: "app Error",
    message: error.message,
  });
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
  
  // Initialize all active jobs after server starts
  const { initializeJobs } = require("./app/utils/jobInitializer");
  const { cleanOrphanedRepeatableJobs } = require("./app/utils/cleanOrphanedJobs");
  
  setTimeout(async () => {
    try {
      // First clean orphaned repeatable jobs from Redis
      await cleanOrphanedRepeatableJobs();
      
      // Then initialize active jobs from DB
      await initializeJobs();
    } catch (error) {
      console.error("[Startup] Initialization error:", error);
    }
  }, 2000); // Wait 2 seconds for all connections to establish
});



