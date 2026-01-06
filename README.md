# Ekalsutra Cron Server Service

A production-ready Jobs API + background worker system built with BullMQ, Redis Cloud, and MongoDB.

## Features

- ✅ **Full CRUD operations** for job management
- ✅ **BullMQ** for reliable job queuing and processing
- ✅ **Redis Cloud** for queue storage (free tier compatible)
- ✅ **MongoDB** for persistent job metadata and history
- ✅ **Multiple schedule types**: Cron patterns, intervals, immediate execution
- ✅ **Job control**: Pause, resume, stop, pause until specific date
- ✅ **Complete job history** tracking with success/failure logs
- ✅ **Request validation** using Joi
- ✅ **HTTP request jobs** with configurable retry logic
- ✅ **Statistics and monitoring** endpoints
- ✅ **Production-ready** error handling

## Tech Stack

- **Node.js** (>=18)
- **Express.js** - Web framework
- **BullMQ** - Job queue system
- **ioredis** - Redis client
- **Mongoose** - MongoDB ODM
- **Joi** - Request validation
- **Axios** - HTTP client

## Prerequisites

1. **Node.js** >= 18
2. **MongoDB** connection (already configured in development.json)
3. **Redis Cloud** account (free tier):
   - Sign up at https://redis.com/try-free/
   - Create a free database
   - Get connection details (host, port, password)

## Setup Instructions

### 1. Configure Redis Cloud

Update `config/development.json` with your Redis Cloud credentials:

```json
{
  "redisHost": "your-redis-host.cloud.redislabs.com",
  "redisPort": 12345,
  "redisPassword": "your-redis-password"
}
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Run the Application

**Development mode:**
```bash
npm run dev
```

**Production mode:**
```bash
npm run prod
```

**With nodemon:**
```bash
npm start
```

The server will start on `http://localhost:3400`

## API Endpoints

### Job Management

#### Create Job
```http
POST /api/jobs
Content-Type: application/json

{
  "name": "Daily Health Check",
  "description": "Check API health every day",
  "type": "http_request",
  "httpConfig": {
    "method": "GET",
    "url": "https://api.example.com/health",
    "headers": {
      "Authorization": "Bearer token123"
    }
  },
  "schedule": {
    "type": "cron",
    "pattern": "0 9 * * *"
  },
  "retry": {
    "attempts": 3,
    "backoff": {
      "type": "exponential",
      "delay": 1000
    }
  },
  "timeout": 30000
}
```

#### Get All Jobs
```http
GET /api/jobs?status=active&page=1&limit=20&sortBy=createdAt&sortOrder=desc
```

#### Get Job by ID
```http
GET /api/jobs/:id
```

#### Update Job
```http
PUT /api/jobs/:id
Content-Type: application/json

{
  "name": "Updated Job Name",
  "description": "Updated description"
}
```

#### Delete Job
```http
DELETE /api/jobs/:id
```

#### Control Job (Pause/Resume/Stop)
```http
POST /api/jobs/:id/control
Content-Type: application/json

{
  "action": "pause"
}
```

Actions: `pause`, `resume`, `stop`, `pause_until`

For `pause_until`:
```json
{
  "action": "pause_until",
  "pausedUntil": "2025-12-31T23:59:59Z"
}
```

#### Run Job Immediately
```http
POST /api/jobs/:id/run
```

### Job History & Statistics

#### Get Job History
```http
GET /api/jobs/:id/history?status=success&page=1&limit=20
```

#### Get Job Statistics
```http
GET /api/jobs/:id/statistics
```

#### Get Queue Statistics
```http
GET /api/jobs/stats
```

## Schedule Types

### 1. Cron Pattern
```json
{
  "schedule": {
    "type": "cron",
    "pattern": "*/5 * * * *"
  }
}
```

Common cron patterns:
- `*/5 * * * *` - Every 5 minutes
- `0 * * * *` - Every hour
- `0 9 * * *` - Every day at 9 AM
- `0 0 * * 0` - Every Sunday at midnight

### 2. Interval
```json
{
  "schedule": {
    "type": "interval",
    "interval": 60000
  }
}
```
Interval in milliseconds (minimum 1000ms)

### 3. Immediate
```json
{
  "schedule": {
    "type": "immediate"
  }
}
```
Runs once immediately

## Job Types

### HTTP Request Job
```json
{
  "type": "http_request",
  "httpConfig": {
    "method": "POST",
    "url": "https://api.example.com/webhook",
    "headers": {
      "Content-Type": "application/json",
      "Authorization": "Bearer token"
    },
    "data": {
      "message": "Hello from cron job"
    }
  }
}
```

Supported methods: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`

## Job Control & Status

### Job Statuses
- `active` - Job is running normally
- `paused` - Job is paused indefinitely
- `stopped` - Job is stopped (won't run)
- `paused_until` - Job is paused until a specific date

### Control Actions

**Pause Job:**
```bash
curl -X POST http://localhost:3400/api/jobs/ID/control \
  -H "Content-Type: application/json" \
  -d '{"action": "pause"}'
```

**Resume Job:**
```bash
curl -X POST http://localhost:3400/api/jobs/ID/control \
  -H "Content-Type: application/json" \
  -d '{"action": "resume"}'
```

**Stop Job:**
```bash
curl -X POST http://localhost:3400/api/jobs/ID/control \
  -H "Content-Type: application/json" \
  -d '{"action": "stop"}'
```

**Pause Until Date:**
```bash
curl -X POST http://localhost:3400/api/jobs/ID/control \
  -H "Content-Type: application/json" \
  -d '{"action": "pause_until", "pausedUntil": "2025-12-31T23:59:59Z"}'
```

## Job History

Every job execution is logged in the database with:
- Execution status (pending, running, success, failed, timeout)
- Start and completion timestamps
- Duration
- Request/response details
- Error information (if failed)
- Execution logs

Query history:
```http
GET /api/jobs/:id/history?status=failed&startDate=2025-01-01&endDate=2025-12-31
```

## Example Use Cases

### 1. Daily Report Generation
```json
{
  "name": "Daily Sales Report",
  "type": "http_request",
  "httpConfig": {
    "method": "POST",
    "url": "https://api.example.com/reports/generate",
    "headers": {
      "Authorization": "Bearer YOUR_TOKEN"
    },
    "data": {
      "reportType": "sales",
      "period": "daily"
    }
  },
  "schedule": {
    "type": "cron",
    "pattern": "0 8 * * *"
  }
}
```

### 2. Health Check Every 5 Minutes
```json
{
  "name": "API Health Check",
  "type": "http_request",
  "httpConfig": {
    "method": "GET",
    "url": "https://api.example.com/health"
  },
  "schedule": {
    "type": "interval",
    "interval": 300000
  }
}
```

### 3. Database Cleanup Weekly
```json
{
  "name": "Weekly DB Cleanup",
  "type": "http_request",
  "httpConfig": {
    "method": "POST",
    "url": "https://api.example.com/cleanup"
  },
  "schedule": {
    "type": "cron",
    "pattern": "0 2 * * 0"
  }
}
```

## Project Structure

```
ekalsutra-cronServer-service/
├── app/
│   ├── config/
│   │   ├── db.config.js          # MongoDB connection
│   │   └── redis.config.js       # Redis connection
│   ├── controllers/
│   │   └── job.controller.js     # Job business logic
│   ├── middleware/
│   │   ├── error.middleware.js   # Error handling
│   │   └── validate.middleware.js # Request validation
│   ├── models/
│   │   ├── job.model.js          # Job schema
│   │   └── jobHistory.model.js   # Job history schema
│   ├── routes/
│   │   └── job.routes.js         # API routes
│   ├── schemaValidator/
│   │   └── job.validator.js      # Joi schemas
│   └── helper/
│       └── misc.controller.js    # Utility functions
│       └── queue.helper.js      # BullMQ queue management
│       └── worker.helper.js     # Background worker
├── config/
│   ├── development.json          # Dev environment config
│   └── production.json           # Prod environment config
├── app.js                        # Application entry point
└── package.json
```

## Monitoring

### View Queue Statistics
```bash
curl http://localhost:3400/api/jobs/stats
```

Response:
```json
{
  "success": true,
  "data": {
    "queue": {
      "waiting": 5,
      "active": 2,
      "completed": 150,
      "failed": 3,
      "delayed": 0
    },
    "jobs": [
      { "_id": "active", "count": 10 },
      { "_id": "paused", "count": 2 }
    ],
    "repeatableJobsCount": 8
  }
}
```

### View Job Statistics
```bash
curl http://localhost:3400/api/jobs/:id/statistics
```

## Error Handling

All errors are properly handled and logged:
- Validation errors (400)
- Not found errors (404)
- Server errors (500)
- Queue errors
- MongoDB errors

## Production Deployment

1. **Set environment variable:**
   ```bash
   export NODE_ENV=production
   ```

2. **Update production.json** with production credentials

3. **Use process manager (PM2):**
   ```bash
   npm install -g pm2
   pm2 start app.js --name "cron-server"
   pm2 startup
   pm2 save
   ```

4. **Monitor logs:**
   ```bash
   pm2 logs cron-server
   ```

## Troubleshooting

### Redis Connection Issues
- Verify Redis Cloud credentials in development.json
- Check if Redis instance is running
- Ensure firewall allows connection

### MongoDB Connection Issues
- Verify MongoDB connection string
- Check network access in MongoDB Atlas

### Jobs Not Running
- Check job status (must be "active")
- Verify worker is running (check logs)
- Check Redis connection
- Review job history for errors

## Support

For issues or questions, check the logs:
- Application logs: Console output
- Job execution logs: JobHistory collection in MongoDB
- Queue status: GET /api/jobs/stats

## License

ISC
