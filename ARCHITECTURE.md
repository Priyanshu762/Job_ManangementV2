# System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                        EKALSUTRA CRON SERVER                        │
│                     Jobs API + Background Worker                    │
└─────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────┐
│                          CLIENT REQUESTS                            │
│                    (REST API - Port 3400)                           │
└────────────────────────────────┬────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────┐
│                           EXPRESS APP                               │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────────────┐     │
│  │   Morgan     │  │ Body Parser  │  │   CORS Headers         │     │
│  │   Logging    │  │              │  │                        │     │
│  └──────────────┘  └──────────────┘  └────────────────────────┘     │
└────────────────────────────────┬────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────┐
│                          API ROUTES                                 │
│                      /api/jobs/*                                    │
│  ┌──────────────────────────────────────────────────────────┐       │
│  │  POST   /api/jobs              - Create Job              │       │
│  │  GET    /api/jobs              - List Jobs               │       │
│  │  GET    /api/jobs/:id          - Get Job                 │       │
│  │  PUT    /api/jobs/:id          - Update Job              │       │
│  │  DELETE /api/jobs/:id          - Delete Job              │       │
│  │  POST   /api/jobs/:id/control  - Control Job             │       │
│  │  POST   /api/jobs/:id/run      - Run Job Now             │       │
│  │  GET    /api/jobs/:id/history  - Get History             │       │
│  │  GET    /api/jobs/:id/statistics - Get Stats             │       │
│  │  GET    /api/jobs/stats        - Queue Stats             │       │
│  └──────────────────────────────────────────────────────────┘       │
└────────────────────────────────┬────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     VALIDATION MIDDLEWARE                           │
│                        (Joi Schemas)                                │
│  ┌──────────────────────────────────────────────────────────┐       │
│  │  • createJobSchema    • updateJobSchema                  │       │
│  │  • jobControlSchema   • jobHistoryQuerySchema            │       │
│  │  • jobListQuerySchema                                    │       │
│  └──────────────────────────────────────────────────────────┘       │
└────────────────────────────────┬────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────┐
│                       JOB CONTROLLER                                │
│                    (Business Logic)                                 │
│  ┌──────────────────────────────────────────────────────────┐       │
│  │  • Create/Read/Update/Delete Jobs                        │       │
│  │  • Pause/Resume/Stop Jobs                                │       │
│  │  • Manual Job Execution                                  │       │
│  │  • History & Statistics                                  │       │
│  └──────────────────────────────────────────────────────────┘       │
└──────┬──────────────────────────────────────────────────────┬───────┘
       │                                                       │
       ▼                                                       ▼
┌─────────────────────────┐                     ┌─────────────────────────┐
│   MONGODB (Mongoose)    │                     │   REDIS CLOUD           │
│                         │                     │   (ioredis)             │
│  ┌──────────────────┐   │                     │                         │
│  │  Job Model       │   │                     │  ┌──────────────────┐   │
│  │  - Metadata      │   │                     │  │  BullMQ Queue    │   │
│  │  - Config        │   │                     │  │  - jobs-queue    │   │
│  │  - Schedule      │   │                     │  │  - Repeatable    │   │
│  │  - Status        │   │                     │  │  - Delayed       │   │
│  │  - Statistics    │   │                     │  │  - Active        │   │
│  └──────────────────┘   │                     │  └──────────────────┘   │
│                         │                     │                         │
│  ┌──────────────────┐   │                     └─────────────────────────┘
│  │ JobHistory Model │   │                                 │
│  │  - Execution     │   │                                 │
│  │  - Status        │   │                                 ▼
│  │  - Request/Resp  │   │                     ┌─────────────────────────┐
│  │  - Errors        │   │                     │   QUEUE SERVICE         │
│  │  - Logs          │   │                     │                         │
│  └──────────────────┘   │                     │  • addJob()             │
└─────────────────────────┘                     │  • removeJob()          │
                                                │  • pauseJob()           │
                                                │  • resumeJob()          │
                                                │  • getJobStats()        │
                                                └───────────┬─────────────┘
                                                            │
                                                            ▼
                                                ┌─────────────────────────┐
                                                │   WORKER SERVICE        │
                                                │   (Background Process)  │
                                                │                         │
                                                │  ┌──────────────────┐   │
                                                │  │ BullMQ Worker    │   │
                                                │  │ • Concurrency: 5 │   │
                                                │  │ • Rate: 10/sec   │   │
                                                │  │ • Auto-retry     │   │
                                                │  └──────────────────┘   │
                                                │           │             │
                                                │           ▼             │
                                                │  ┌──────────────────┐   │
                                                │  │ Process Job      │   │
                                                │  │ 1. Fetch from DB │   │
                                                │  │ 2. Check status  │   │
                                                │  │ 3. Create history│   │
                                                │  │ 4. Execute HTTP  │   │
                                                │  │ 5. Log result    │   │
                                                │  │ 6. Update stats  │   │
                                                │  └──────────────────┘   │
                                                └───────────┬─────────────┘
                                                            │
                                                            ▼
                                                ┌─────────────────────────┐
                                                │   EXTERNAL APIs         │
                                                │   (HTTP Requests)       │
                                                │                         │
                                                │  • GET/POST/PUT/PATCH   │
                                                │  • Custom Headers       │
                                                │  • Request Data         │
                                                │  • Timeout Control      │
                                                └─────────────────────────┘


═══════════════════════════════════════════════════════════════════════
                          DATA FLOW EXAMPLE
═══════════════════════════════════════════════════════════════════════

1. CREATE JOB:
   Client → POST /api/jobs → Validate → Controller → Save to MongoDB
                                                   → Add to Redis Queue

2. JOB EXECUTION (Automatic):
   Redis Queue → Worker picks job → Fetch from MongoDB → Execute HTTP
              → Save result to JobHistory → Update Job stats

3. CONTROL JOB:
   Client → POST /api/jobs/:id/control → Validate → Controller
          → Update MongoDB status → Pause/Resume/Stop in Redis

4. VIEW HISTORY:
   Client → GET /api/jobs/:id/history → Controller → Query JobHistory
          → Return paginated results

5. STATISTICS:
   Client → GET /api/jobs/stats → Controller → Query Redis + MongoDB
          → Return aggregated stats


═══════════════════════════════════════════════════════════════════════
                      JOB LIFECYCLE STATES
═══════════════════════════════════════════════════════════════════════

                    ┌──────────────┐
                    │  JOB CREATED │
                    └──────┬───────┘
                           │
                           ▼
                    ┌──────────────┐
                    │    ACTIVE    │◄─────────┐
                    └──────┬───────┘          │
                           │                  │
                  ┌────────┼────────┐         │
                  │        │        │         │
                  ▼        ▼        ▼         │
           ┌─────────┐ ┌──────┐ ┌─────────┐   │
           │ PAUSED  │ │PAUSED│ │ STOPPED │   │
           │         │ │UNTIL │ │         │   │
           └────┬────┘ └───┬──┘ └─────────┘   │
                │          │                  │
                │          │ (auto-resume)    │
                └──────────┴──────────────────┘
                         RESUME


═══════════════════════════════════════════════════════════════════════
                        SCHEDULE TYPES
═══════════════════════════════════════════════════════════════════════

1. CRON:
   • Pattern-based (e.g., "0 9 * * *")
   • Repeats automatically
   • Supports complex schedules

2. INTERVAL:
   • Time-based (e.g., 300000 = 5 minutes)
   • Fixed intervals
   • Continuous execution

3. IMMEDIATE:
   • Run once now
   • No repeat
   • One-time execution


═══════════════════════════════════════════════════════════════════════
                      MONITORING & LOGS
═══════════════════════════════════════════════════════════════════════

Console Logs:
  • Server startup
  • Redis/MongoDB connections
  • Worker events (active, completed, failed)
  • Job execution details

Database Logs:
  • JobHistory collection (all executions)
  • Request/Response data
  • Error stack traces
  • Performance metrics

Queue Stats:
  • Waiting jobs
  • Active jobs
  • Completed jobs
  • Failed jobs
  • Delayed jobs
```
