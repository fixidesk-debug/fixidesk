const client = require('prom-client');
const { logger } = require('./logger');

// Create a Registry to register the metrics
const register = new client.Registry();

// Add default metrics
client.collectDefaultMetrics({
  register,
  prefix: 'fixidesk_api_',
  gcDurationBuckets: [0.001, 0.01, 0.1, 1, 2, 5]
});

// Custom metrics
const httpRequestDuration = new client.Histogram({
  name: 'fixidesk_api_http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.1, 0.3, 0.5, 0.7, 1, 3, 5, 7, 10]
});

const httpRequestsTotal = new client.Counter({
  name: 'fixidesk_api_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});

const activeConnections = new client.Gauge({
  name: 'fixidesk_api_active_connections',
  help: 'Number of active connections'
});

const databaseConnectionPool = new client.Gauge({
  name: 'fixidesk_api_database_pool_connections',
  help: 'Database connection pool status',
  labelNames: ['type'] // 'total', 'idle', 'waiting'
});

const redisConnectionStatus = new client.Gauge({
  name: 'fixidesk_api_redis_connection_status',
  help: 'Redis connection status (1 = connected, 0 = disconnected)'
});

const businessMetrics = {
  ticketsCreated: new client.Counter({
    name: 'fixidesk_tickets_created_total',
    help: 'Total number of tickets created',
    labelNames: ['org_id', 'priority']
  }),
  
  aiInteractions: new client.Counter({
    name: 'fixidesk_ai_interactions_total',
    help: 'Total number of AI interactions',
    labelNames: ['org_id', 'type', 'model']
  }),
  
  apiErrors: new client.Counter({
    name: 'fixidesk_api_errors_total',
    help: 'Total number of API errors',
    labelNames: ['error_type', 'endpoint']
  }),
  
  responseTime: new client.Summary({
    name: 'fixidesk_api_response_time_seconds',
    help: 'API response time in seconds',
    labelNames: ['endpoint'],
    percentiles: [0.5, 0.9, 0.95, 0.99]
  })
};

// Register all metrics
register.registerMetric(httpRequestDuration);
register.registerMetric(httpRequestsTotal);
register.registerMetric(activeConnections);
register.registerMetric(databaseConnectionPool);
register.registerMetric(redisConnectionStatus);
Object.values(businessMetrics).forEach(metric => register.registerMetric(metric));

// Middleware to collect HTTP metrics
const metricsMiddleware = (req, res, next) => {
  const start = Date.now();
  
  // Increment active connections
  activeConnections.inc();
  
  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    const route = req.route?.path || req.path || 'unknown';
    const method = req.method;
    const statusCode = res.statusCode.toString();
    
    // Record metrics
    httpRequestDuration
      .labels(method, route, statusCode)
      .observe(duration);
    
    httpRequestsTotal
      .labels(method, route, statusCode)
      .inc();
    
    businessMetrics.responseTime
      .labels(route)
      .observe(duration);
    
    // Decrement active connections
    activeConnections.dec();
    
    // Log slow requests
    if (duration > 2) {
      logger.warn('Slow request detected', {
        method,
        route,
        duration: `${duration}s`,
        statusCode
      });
    }
  });
  
  next();
};

// Function to update database pool metrics
const updateDatabaseMetrics = (poolStats) => {
  if (poolStats) {
    databaseConnectionPool.labels('total').set(poolStats.totalCount || 0);
    databaseConnectionPool.labels('idle').set(poolStats.idleCount || 0);
    databaseConnectionPool.labels('waiting').set(poolStats.waitingCount || 0);
  }
};

// Function to update Redis connection status
const updateRedisMetrics = (isConnected) => {
  redisConnectionStatus.set(isConnected ? 1 : 0);
};

// Function to record business events
const recordBusinessEvent = {
  ticketCreated: (orgId, priority = 'medium') => {
    businessMetrics.ticketsCreated.labels(orgId, priority).inc();
  },
  
  aiInteraction: (orgId, type = 'chat', model = 'gemini') => {
    businessMetrics.aiInteractions.labels(orgId, type, model).inc();
  },
  
  apiError: (errorType, endpoint) => {
    businessMetrics.apiErrors.labels(errorType, endpoint).inc();
  }
};

// Metrics collection interval
const startMetricsCollection = (dbPool, redis) => {
  setInterval(() => {
    try {
      // Update database metrics
      if (dbPool && typeof dbPool.getStats === 'function') {
        updateDatabaseMetrics(dbPool.getStats());
      }
      
      // Update Redis metrics
      if (redis) {
        updateRedisMetrics(redis.status === 'ready');
      }
      
    } catch (error) {
      logger.error('Error collecting metrics', {
        error: error.message,
        stack: error.stack
      });
    }
  }, 30000); // Collect every 30 seconds
};

// Metrics endpoint handler
const metricsHandler = async (req, res) => {
  try {
    res.set('Content-Type', register.contentType);
    const metrics = await register.metrics();
    res.send(metrics);
  } catch (error) {
    logger.error('Error generating metrics', {
      error: error.message,
      stack: error.stack
    });
    res.status(500).send('Error generating metrics');
  }
};

module.exports = {
  register,
  metricsMiddleware,
  metricsHandler,
  updateDatabaseMetrics,
  updateRedisMetrics,
  recordBusinessEvent,
  startMetricsCollection
};
