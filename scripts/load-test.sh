#!/bin/bash

# FixiDesk Load Testing Script
# Tests API endpoints, WebSocket connections, and database performance

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log() { echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"; }
error() { echo -e "${RED}[ERROR]${NC} $1" >&2; }
success() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }
warning() { echo -e "${YELLOW}[WARNING]${NC} $1"; }

# Configuration
BASE_URL=${1:-"http://localhost:3000"}
CONCURRENT_USERS=${2:-50}
TEST_DURATION=${3:-300}  # 5 minutes
RAMP_UP_TIME=${4:-60}    # 1 minute

# Test results directory
RESULTS_DIR="load-test-results/$(date +%Y%m%d_%H%M%S)"
mkdir -p "$RESULTS_DIR"

# Install dependencies if needed
install_dependencies() {
    log "Checking load testing dependencies..."
    
    # Install Apache Bench if not available
    if ! command -v ab &> /dev/null; then
        log "Installing Apache Bench..."
        sudo apt-get update && sudo apt-get install -y apache2-utils
    fi
    
    # Install wrk if not available
    if ! command -v wrk &> /dev/null; then
        log "Installing wrk..."
        sudo apt-get install -y wrk
    fi
    
    # Install Node.js dependencies for WebSocket testing
    if [[ ! -f "package.json" ]] || ! npm list ws &> /dev/null; then
        log "Installing WebSocket testing dependencies..."
        npm install ws artillery autocannon --save-dev
    fi
    
    success "Dependencies installed"
}

# Test API endpoints
test_api_endpoints() {
    log "Testing API endpoints..."
    
    # Health check endpoint
    log "Testing health endpoint..."
    ab -n 1000 -c 10 "$BASE_URL/health" > "$RESULTS_DIR/health_test.txt" 2>&1
    
    # Authentication endpoint (if available)
    if curl -s "$BASE_URL/auth/login" > /dev/null; then
        log "Testing authentication endpoint..."
        ab -n 500 -c 5 -p test-data/login.json -T application/json "$BASE_URL/auth/login" > "$RESULTS_DIR/auth_test.txt" 2>&1
    fi
    
    # Tickets API
    log "Testing tickets API..."
    ab -n 2000 -c 20 "$BASE_URL/api/tickets" > "$RESULTS_DIR/tickets_test.txt" 2>&1
    
    # Analytics API
    log "Testing analytics API..."
    ab -n 1000 -c 10 "$BASE_URL/api/analytics/overview" > "$RESULTS_DIR/analytics_test.txt" 2>&1
    
    success "API endpoint tests completed"
}

# Test with wrk for more detailed metrics
test_with_wrk() {
    log "Running wrk performance tests..."
    
    # Test main endpoints with wrk
    wrk -t12 -c400 -d30s --latency "$BASE_URL/health" > "$RESULTS_DIR/wrk_health.txt" 2>&1
    wrk -t12 -c400 -d30s --latency "$BASE_URL/api/tickets" > "$RESULTS_DIR/wrk_tickets.txt" 2>&1
    wrk -t12 -c400 -d30s --latency "$BASE_URL/api/analytics/overview" > "$RESULTS_DIR/wrk_analytics.txt" 2>&1
    
    success "wrk performance tests completed"
}

# Create test data
create_test_data() {
    log "Creating test data..."
    
    mkdir -p test-data
    
    # Login payload
    cat > test-data/login.json << EOF
{
    "email": "test@example.com",
    "password": "testpassword123"
}
EOF

    # Ticket creation payload
    cat > test-data/ticket.json << EOF
{
    "subject": "Load Test Ticket",
    "description": "This is a test ticket created during load testing",
    "priority": "medium",
    "category": "technical"
}
EOF

    # User registration payload
    cat > test-data/register.json << EOF
{
    "name": "Load Test User",
    "email": "loadtest@example.com",
    "password": "testpassword123"
}
EOF

    success "Test data created"
}

# WebSocket load testing
test_websockets() {
    log "Testing WebSocket connections..."
    
    cat > test-websocket.js << 'EOF'
const WebSocket = require('ws');
const fs = require('fs');

const BASE_URL = process.argv[2] || 'ws://localhost:3000';
const CONCURRENT_CONNECTIONS = parseInt(process.argv[3]) || 50;
const TEST_DURATION = parseInt(process.argv[4]) || 60000; // 1 minute

let connectedSockets = 0;
let messagesReceived = 0;
let messagesSent = 0;
let errors = 0;
let startTime = Date.now();

console.log(`Starting WebSocket load test with ${CONCURRENT_CONNECTIONS} connections for ${TEST_DURATION}ms`);

const results = {
    startTime: new Date().toISOString(),
    targetConnections: CONCURRENT_CONNECTIONS,
    testDuration: TEST_DURATION,
    connectedSockets: 0,
    messagesSent: 0,
    messagesReceived: 0,
    errors: 0,
    avgLatency: 0,
    connectionTimes: []
};

for (let i = 0; i < CONCURRENT_CONNECTIONS; i++) {
    setTimeout(() => {
        const connectStart = Date.now();
        const ws = new WebSocket(`${BASE_URL}/ws`);
        
        ws.on('open', () => {
            connectedSockets++;
            results.connectionTimes.push(Date.now() - connectStart);
            
            // Send periodic messages
            const interval = setInterval(() => {
                if (ws.readyState === WebSocket.OPEN) {
                    ws.send(JSON.stringify({
                        type: 'ping',
                        timestamp: Date.now(),
                        clientId: i
                    }));
                    messagesSent++;
                }
            }, 1000);
            
            setTimeout(() => {
                clearInterval(interval);
                ws.close();
            }, TEST_DURATION);
        });
        
        ws.on('message', (data) => {
            messagesReceived++;
        });
        
        ws.on('error', (error) => {
            errors++;
            console.error(`WebSocket error: ${error.message}`);
        });
        
        ws.on('close', () => {
            connectedSockets--;
        });
        
    }, i * 100); // Stagger connections
}

setTimeout(() => {
    results.endTime = new Date().toISOString();
    results.connectedSockets = connectedSockets;
    results.messagesSent = messagesSent;
    results.messagesReceived = messagesReceived;
    results.errors = errors;
    results.avgLatency = results.connectionTimes.reduce((a, b) => a + b, 0) / results.connectionTimes.length;
    
    console.log('\nWebSocket Load Test Results:');
    console.log(`Connected Sockets: ${results.connectedSockets}/${results.targetConnections}`);
    console.log(`Messages Sent: ${results.messagesSent}`);
    console.log(`Messages Received: ${results.messagesReceived}`);
    console.log(`Errors: ${results.errors}`);
    console.log(`Average Connection Time: ${results.avgLatency.toFixed(2)}ms`);
    
    fs.writeFileSync('load-test-results/websocket_results.json', JSON.stringify(results, null, 2));
    process.exit(0);
}, TEST_DURATION + 5000);
EOF

    node test-websocket.js "$BASE_URL" "$CONCURRENT_USERS" "$((TEST_DURATION * 1000))"
    rm test-websocket.js
    
    success "WebSocket tests completed"
}

# Database performance testing
test_database_performance() {
    log "Testing database performance..."
    
    cat > test-db-performance.js << 'EOF'
const { Pool } = require('pg');
const fs = require('fs');

const pool = new Pool({
    connectionString: process.env.DATABASE_URL
});

async function runDatabaseTests() {
    const results = {
        startTime: new Date().toISOString(),
        tests: {}
    };
    
    try {
        // Test 1: Simple SELECT queries
        console.log('Testing simple SELECT queries...');
        const selectStart = Date.now();
        const promises = [];
        
        for (let i = 0; i < 100; i++) {
            promises.push(pool.query('SELECT NOW()'));
        }
        
        await Promise.all(promises);
        results.tests.simpleSelect = {
            duration: Date.now() - selectStart,
            queries: 100,
            qps: 100 / ((Date.now() - selectStart) / 1000)
        };
        
        // Test 2: Complex JOIN queries
        console.log('Testing complex JOIN queries...');
        const joinStart = Date.now();
        const joinPromises = [];
        
        for (let i = 0; i < 50; i++) {
            joinPromises.push(pool.query(`
                SELECT t.*, u.name as user_name, c.name as customer_name 
                FROM tickets t 
                LEFT JOIN users u ON t.assigned_to = u.id 
                LEFT JOIN customers c ON t.customer_id = c.id 
                LIMIT 10
            `));
        }
        
        await Promise.all(joinPromises);
        results.tests.complexJoin = {
            duration: Date.now() - joinStart,
            queries: 50,
            qps: 50 / ((Date.now() - joinStart) / 1000)
        };
        
        // Test 3: INSERT operations
        console.log('Testing INSERT operations...');
        const insertStart = Date.now();
        const insertPromises = [];
        
        for (let i = 0; i < 100; i++) {
            insertPromises.push(pool.query(`
                INSERT INTO audit_logs (user_id, action, details, created_at) 
                VALUES ($1, $2, $3, NOW())
            `, [1, 'load_test', { test: true, iteration: i }]));
        }
        
        await Promise.all(insertPromises);
        results.tests.insert = {
            duration: Date.now() - insertStart,
            queries: 100,
            qps: 100 / ((Date.now() - insertStart) / 1000)
        };
        
        // Test 4: Connection pool stress
        console.log('Testing connection pool stress...');
        const poolStart = Date.now();
        const poolPromises = [];
        
        for (let i = 0; i < 200; i++) {
            poolPromises.push(pool.query('SELECT pg_sleep(0.1)'));
        }
        
        await Promise.all(poolPromises);
        results.tests.connectionPool = {
            duration: Date.now() - poolStart,
            queries: 200,
            qps: 200 / ((Date.now() - poolStart) / 1000)
        };
        
        results.endTime = new Date().toISOString();
        
        console.log('\nDatabase Performance Results:');
        Object.entries(results.tests).forEach(([test, data]) => {
            console.log(`${test}: ${data.queries} queries in ${data.duration}ms (${data.qps.toFixed(2)} QPS)`);
        });
        
        fs.writeFileSync('load-test-results/database_results.json', JSON.stringify(results, null, 2));
        
    } catch (error) {
        console.error('Database test error:', error);
        results.error = error.message;
        fs.writeFileSync('load-test-results/database_results.json', JSON.stringify(results, null, 2));
    } finally {
        await pool.end();
    }
}

runDatabaseTests();
EOF

    if [[ -n "$DATABASE_URL" ]]; then
        node test-db-performance.js
        rm test-db-performance.js
        success "Database performance tests completed"
    else
        warning "DATABASE_URL not set, skipping database tests"
    fi
}

# Memory and CPU monitoring during tests
monitor_system_resources() {
    log "Starting system resource monitoring..."
    
    cat > monitor-resources.sh << 'EOF'
#!/bin/bash
RESULTS_FILE="load-test-results/system_resources.csv"
echo "timestamp,cpu_percent,memory_percent,disk_io,network_io" > "$RESULTS_FILE"

while true; do
    timestamp=$(date +%s)
    cpu_percent=$(top -bn1 | grep "Cpu(s)" | awk '{print $2}' | sed 's/%us,//')
    memory_percent=$(free | grep Mem | awk '{printf("%.1f", $3/$2 * 100.0)}')
    disk_io=$(iostat -d 1 1 | tail -n +4 | awk '{sum+=$4} END {print sum}')
    network_io=$(cat /proc/net/dev | grep eth0 | awk '{print $2+$10}')
    
    echo "$timestamp,$cpu_percent,$memory_percent,$disk_io,$network_io" >> "$RESULTS_FILE"
    sleep 5
done
EOF

    chmod +x monitor-resources.sh
    ./monitor-resources.sh &
    MONITOR_PID=$!
    
    # Stop monitoring after test duration
    sleep "$TEST_DURATION"
    kill $MONITOR_PID 2>/dev/null || true
    rm monitor-resources.sh
    
    success "System resource monitoring completed"
}

# Generate comprehensive report
generate_report() {
    log "Generating load test report..."
    
    cat > "$RESULTS_DIR/report.html" << EOF
<!DOCTYPE html>
<html>
<head>
    <title>FixiDesk Load Test Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 40px; }
        .header { background: #f8f9fa; padding: 20px; border-radius: 8px; }
        .section { margin: 20px 0; padding: 20px; border: 1px solid #ddd; border-radius: 8px; }
        .metric { display: inline-block; margin: 10px; padding: 10px; background: #e9ecef; border-radius: 4px; }
        .success { color: #28a745; }
        .warning { color: #ffc107; }
        .error { color: #dc3545; }
        pre { background: #f8f9fa; padding: 10px; border-radius: 4px; overflow-x: auto; }
    </style>
</head>
<body>
    <div class="header">
        <h1>FixiDesk Load Test Report</h1>
        <p>Generated: $(date)</p>
        <p>Target URL: $BASE_URL</p>
        <p>Concurrent Users: $CONCURRENT_USERS</p>
        <p>Test Duration: $TEST_DURATION seconds</p>
    </div>
    
    <div class="section">
        <h2>Test Summary</h2>
        <div class="metric">
            <strong>API Endpoints:</strong> $(ls "$RESULTS_DIR"/*_test.txt 2>/dev/null | wc -l) tests
        </div>
        <div class="metric">
            <strong>WebSocket Tests:</strong> $(test -f "$RESULTS_DIR/websocket_results.json" && echo "Completed" || echo "Skipped")
        </div>
        <div class="metric">
            <strong>Database Tests:</strong> $(test -f "$RESULTS_DIR/database_results.json" && echo "Completed" || echo "Skipped")
        </div>
    </div>
EOF

    # Add API test results
    if ls "$RESULTS_DIR"/*_test.txt &> /dev/null; then
        echo '<div class="section"><h2>API Test Results</h2>' >> "$RESULTS_DIR/report.html"
        for file in "$RESULTS_DIR"/*_test.txt; do
            test_name=$(basename "$file" .txt)
            echo "<h3>$test_name</h3>" >> "$RESULTS_DIR/report.html"
            echo "<pre>$(cat "$file")</pre>" >> "$RESULTS_DIR/report.html"
        done
        echo '</div>' >> "$RESULTS_DIR/report.html"
    fi
    
    # Add WebSocket results
    if [[ -f "$RESULTS_DIR/websocket_results.json" ]]; then
        echo '<div class="section"><h2>WebSocket Test Results</h2>' >> "$RESULTS_DIR/report.html"
        echo "<pre>$(cat "$RESULTS_DIR/websocket_results.json")</pre>" >> "$RESULTS_DIR/report.html"
        echo '</div>' >> "$RESULTS_DIR/report.html"
    fi
    
    # Add Database results
    if [[ -f "$RESULTS_DIR/database_results.json" ]]; then
        echo '<div class="section"><h2>Database Performance Results</h2>' >> "$RESULTS_DIR/report.html"
        echo "<pre>$(cat "$RESULTS_DIR/database_results.json")</pre>" >> "$RESULTS_DIR/report.html"
        echo '</div>' >> "$RESULTS_DIR/report.html"
    fi
    
    echo '</body></html>' >> "$RESULTS_DIR/report.html"
    
    success "Load test report generated: $RESULTS_DIR/report.html"
}

# Main execution
main() {
    log "Starting FixiDesk load testing..."
    log "Target: $BASE_URL"
    log "Concurrent Users: $CONCURRENT_USERS"
    log "Duration: $TEST_DURATION seconds"
    
    install_dependencies
    create_test_data
    
    # Start system monitoring in background
    monitor_system_resources &
    MONITOR_PID=$!
    
    # Run tests
    test_api_endpoints
    test_with_wrk
    test_websockets
    test_database_performance
    
    # Stop monitoring
    kill $MONITOR_PID 2>/dev/null || true
    
    # Generate report
    generate_report
    
    success "Load testing completed. Results saved to: $RESULTS_DIR"
    
    # Cleanup
    rm -rf test-data
}

# Run main function
main "$@"
