const Redis = require("ioredis");
const config = require("config");

const redisHost = config.get("redisHost");
const redisPort = config.get("redisPort");
const redisPassword = config.get("redisPassword");

console.log("***** Initializing Redis Connection ***");

// Create Redis connection for BullMQ
const redisConnection = new Redis({
  host: redisHost,
  port: redisPort,
  password: redisPassword,
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  retryStrategy: (times) => {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
});

redisConnection.on("connect", () => {
  console.log("Redis is connecting...");
});

redisConnection.on("ready", () => {
  console.log("Redis is ready...");
});

redisConnection.on("error", (err) => {
  console.error("Redis connection error:", err);
});

redisConnection.on("close", () => {
  console.log("Redis connection closed");
});

// Handle process termination
process.on("SIGINT", async () => {
  await redisConnection.quit();
  console.log("Redis connection closed through app termination");
  process.exit(0);
});

module.exports = redisConnection;
