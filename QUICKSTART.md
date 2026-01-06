# Quick Start Guide - Ekalsutra Cron Server

## Prerequisites Check

- ✅ Node.js >= 18 installed
- ✅ MongoDB connection (already configured)
- ⏳ Redis Cloud account (need to setup)

## Step-by-Step Setup

### 1. Get Redis Cloud (Free)

1. **Sign up for Redis Cloud:**
   - Go to: https://redis.com/try-free/
   - Click "Get started free"
   - Sign up with your email

2. **Create a database:**
   - After login, click "New Database"
   - Select "Free" plan (30MB, perfect for this use case)
   - Choose region (closest to you)
   - Click "Activate"

3. **Get connection details:**
   - Click on your database
   - Copy these values:
     - **Public endpoint** (e.g., `redis-12345.c1.us-east-1-2.ec2.cloud.redislabs.com:12345`)
     - **Default user password**
   
4. **Update config/development.json:**
   ```json
   {
     "redisHost": "redis-12345.c1.us-east-1-2.ec2.cloud.redislabs.com",
     "redisPort": 12345,
     "redisPassword": "your-password-here"
   }
   ```

### 2. Install Dependencies

```bash
cd ekalsutra-cronServer-service
npm install
```

### 3. Start the Server

```bash
# Development mode with auto-reload
npm start

# Or without auto-reload
npm run dev
```

You should see:
```
Server is running on http://localhost:3400
***** In db.config.js file ***
MongoDB is connected...
***** Initializing Redis Connection ***
Redis is connecting...
Redis is ready...
[Worker] Worker initialized
[Job Initializer] Loading active jobs...
```

### 4. Test the API

**Open your browser:**
```
http://localhost:3400
```

You should see:
```json
{"message":"Welcome to Ekalsutra Cron Backend Service."}
```

### 5. Create Your First Job

**Using cURL:**
```bash
curl -X POST http://localhost:3400/api/jobs \
  -H "Content-Type: application/json" \
  -d '{
    "name": "My First Job",
    "type": "http_request",
    "httpConfig": {
      "method": "GET",
      "url": "https://jsonplaceholder.typicode.com/posts/1"
    },
    "schedule": {
      "type": "immediate"
    }
  }'
```

**Or use Postman:**
1. Import `postman_collection.json`
2. Use "Create Immediate Job" request
3. Send!

### 6. Verify Job Execution

**Get all jobs:**
```bash
curl http://localhost:3400/api/jobs
```

**Get job history (replace JOB_ID):**
```bash
curl http://localhost:3400/api/jobs/JOB_ID/history
```

## Common Issues & Solutions

### Issue: "Redis connection error"
**Solution:**
- Verify Redis credentials in `config/development.json`
- Check if Redis Cloud instance is running
- Ensure firewall allows connection

### Issue: "MongoDB connection error"
**Solution:**
- MongoDB connection is already configured
- Check network connectivity
- Verify MongoDB Atlas allows your IP

### Issue: "Jobs not running"
**Solution:**
- Check job status: `GET /api/jobs/:id`
- Status must be "active"
- Check worker logs in console
- Verify Redis connection

### Issue: "Cannot find module"
**Solution:**
```bash
rm -rf node_modules package-lock.json
npm install
```

## Next Steps

1. **Create a cron job:**
   - Use the examples in `EXAMPLES.md`
   - Set cron pattern: `"0 9 * * *"` (daily at 9 AM)

2. **Monitor your jobs:**
   - View statistics: `GET /api/jobs/stats`
   - View job history: `GET /api/jobs/:id/history`
   - View job details: `GET /api/jobs/:id/statistics`

3. **Control jobs:**
   - Pause: `POST /api/jobs/:id/control` with `{"action": "pause"}`
   - Resume: `POST /api/jobs/:id/control` with `{"action": "resume"}`
   - Stop: `POST /api/jobs/:id/control` with `{"action": "stop"}`

## Example Cron Patterns

```
Every 5 minutes:    */5 * * * *
Every hour:         0 * * * *
Every day at 9 AM:  0 9 * * *
Every Monday:       0 0 * * 1
Every 1st of month: 0 0 1 * *
```

## API Testing Tools

1. **Postman**: Import `postman_collection.json`
2. **cURL**: See examples in `EXAMPLES.md`
3. **REST Client**: Use VS Code extension with `EXAMPLES.md`

## Production Deployment

1. **Update production.json** with production credentials
2. **Set environment:**
   ```bash
   export NODE_ENV=production
   ```
3. **Use PM2:**
   ```bash
   npm install -g pm2
   pm2 start app.js --name cron-server
   pm2 startup
   pm2 save
   ```

## Support

- 📖 Full documentation: `README.md`
- 💡 API examples: `EXAMPLES.md`
- 🔧 Postman collection: `postman_collection.json`

## Health Check

```bash
# Check server
curl http://localhost:3400

# Check queue stats
curl http://localhost:3400/api/jobs/stats

# Check jobs
curl http://localhost:3400/api/jobs
```

---

**You're all set! 🎉**

Start creating jobs and automating your workflows!
