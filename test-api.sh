#!/bin/bash

# Color codes for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

BASE_URL="http://localhost:3400"
API_URL="$BASE_URL/api/jobs"

echo "=================================="
echo "Ekalsutra Cron Server API Tests"
echo "=================================="
echo ""

# Test 1: Check server is running
echo -e "${YELLOW}Test 1: Server Health Check${NC}"
response=$(curl -s -w "\n%{http_code}" $BASE_URL)
http_code=$(echo "$response" | tail -n1)
body=$(echo "$response" | head -n-1)

if [ "$http_code" = "200" ]; then
    echo -e "${GREEN}✓ Server is running${NC}"
    echo "Response: $body"
else
    echo -e "${RED}✗ Server is not responding${NC}"
    exit 1
fi
echo ""

# Test 2: Create an immediate job
echo -e "${YELLOW}Test 2: Create Immediate Job${NC}"
create_response=$(curl -s -X POST $API_URL \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Immediate Job",
    "description": "Testing immediate execution",
    "type": "http_request",
    "httpConfig": {
      "method": "GET",
      "url": "https://jsonplaceholder.typicode.com/posts/1"
    },
    "schedule": {
      "type": "immediate"
    }
  }')

job_id=$(echo $create_response | grep -o '"_id":"[^"]*' | cut -d'"' -f4)

if [ -n "$job_id" ]; then
    echo -e "${GREEN}✓ Job created successfully${NC}"
    echo "Job ID: $job_id"
else
    echo -e "${RED}✗ Failed to create job${NC}"
    echo "Response: $create_response"
fi
echo ""

# Test 3: Get all jobs
echo -e "${YELLOW}Test 3: Get All Jobs${NC}"
jobs_response=$(curl -s "$API_URL?limit=5")
jobs_count=$(echo $jobs_response | grep -o '"total":[0-9]*' | cut -d':' -f2)

if [ -n "$jobs_count" ]; then
    echo -e "${GREEN}✓ Retrieved jobs list${NC}"
    echo "Total jobs: $jobs_count"
else
    echo -e "${RED}✗ Failed to retrieve jobs${NC}"
fi
echo ""

# Test 4: Get job by ID
if [ -n "$job_id" ]; then
    echo -e "${YELLOW}Test 4: Get Job by ID${NC}"
    job_response=$(curl -s "$API_URL/$job_id")
    job_name=$(echo $job_response | grep -o '"name":"[^"]*' | cut -d'"' -f4)
    
    if [ "$job_name" = "Test Immediate Job" ]; then
        echo -e "${GREEN}✓ Retrieved job details${NC}"
        echo "Job Name: $job_name"
    else
        echo -e "${RED}✗ Failed to retrieve job details${NC}"
    fi
    echo ""
fi

# Wait for job to execute
echo -e "${YELLOW}Waiting 5 seconds for job execution...${NC}"
sleep 5
echo ""

# Test 5: Get job history
if [ -n "$job_id" ]; then
    echo -e "${YELLOW}Test 5: Get Job History${NC}"
    history_response=$(curl -s "$API_URL/$job_id/history")
    history_count=$(echo $history_response | grep -o '"total":[0-9]*' | cut -d':' -f2)
    
    if [ -n "$history_count" ] && [ "$history_count" -gt 0 ]; then
        echo -e "${GREEN}✓ Job executed and history recorded${NC}"
        echo "History records: $history_count"
    else
        echo -e "${YELLOW}⚠ No execution history found yet${NC}"
        echo "This may be normal if job hasn't executed yet"
    fi
    echo ""
fi

# Test 6: Get job statistics
if [ -n "$job_id" ]; then
    echo -e "${YELLOW}Test 6: Get Job Statistics${NC}"
    stats_response=$(curl -s "$API_URL/$job_id/statistics")
    run_count=$(echo $stats_response | grep -o '"runCount":[0-9]*' | cut -d':' -f2)
    
    if [ -n "$run_count" ]; then
        echo -e "${GREEN}✓ Retrieved job statistics${NC}"
        echo "Run count: $run_count"
    else
        echo -e "${RED}✗ Failed to retrieve statistics${NC}"
    fi
    echo ""
fi

# Test 7: Update job
if [ -n "$job_id" ]; then
    echo -e "${YELLOW}Test 7: Update Job${NC}"
    update_response=$(curl -s -X PUT "$API_URL/$job_id" \
      -H "Content-Type: application/json" \
      -d '{
        "description": "Updated description from test script"
      }')
    
    updated_desc=$(echo $update_response | grep -o '"description":"[^"]*' | cut -d'"' -f4)
    
    if [ "$updated_desc" = "Updated description from test script" ]; then
        echo -e "${GREEN}✓ Job updated successfully${NC}"
    else
        echo -e "${RED}✗ Failed to update job${NC}"
    fi
    echo ""
fi

# Test 8: Pause job
if [ -n "$job_id" ]; then
    echo -e "${YELLOW}Test 8: Pause Job${NC}"
    pause_response=$(curl -s -X POST "$API_URL/$job_id/control" \
      -H "Content-Type: application/json" \
      -d '{"action": "pause"}')
    
    status=$(echo $pause_response | grep -o '"status":"[^"]*' | cut -d'"' -f4)
    
    if [ "$status" = "paused" ]; then
        echo -e "${GREEN}✓ Job paused successfully${NC}"
    else
        echo -e "${RED}✗ Failed to pause job${NC}"
    fi
    echo ""
fi

# Test 9: Resume job
if [ -n "$job_id" ]; then
    echo -e "${YELLOW}Test 9: Resume Job${NC}"
    resume_response=$(curl -s -X POST "$API_URL/$job_id/control" \
      -H "Content-Type: application/json" \
      -d '{"action": "resume"}')
    
    status=$(echo $resume_response | grep -o '"status":"[^"]*' | cut -d'"' -f4)
    
    if [ "$status" = "active" ]; then
        echo -e "${GREEN}✓ Job resumed successfully${NC}"
    else
        echo -e "${RED}✗ Failed to resume job${NC}"
    fi
    echo ""
fi

# Test 10: Get queue statistics
echo -e "${YELLOW}Test 10: Get Queue Statistics${NC}"
queue_stats=$(curl -s "$API_URL/stats")
if echo "$queue_stats" | grep -q '"queue"'; then
    echo -e "${GREEN}✓ Retrieved queue statistics${NC}"
    echo "$queue_stats" | grep -o '"queue":{[^}]*}' | head -1
else
    echo -e "${RED}✗ Failed to retrieve queue statistics${NC}"
fi
echo ""

# Test 11: Delete job
if [ -n "$job_id" ]; then
    echo -e "${YELLOW}Test 11: Delete Job (cleanup)${NC}"
    delete_response=$(curl -s -X DELETE "$API_URL/$job_id")
    
    if echo "$delete_response" | grep -q '"success":true'; then
        echo -e "${GREEN}✓ Job deleted successfully${NC}"
    else
        echo -e "${RED}✗ Failed to delete job${NC}"
    fi
    echo ""
fi

echo "=================================="
echo -e "${GREEN}All tests completed!${NC}"
echo "=================================="
