const express = require('express');
const prometheus = require('prom-client');
const winston = require('winston');
const DailyRotateFile = require('winston-daily-rotate-file');
const { Pool } = require('pg');
const Redis = require('redis');
const os = require('os');
const fs = require('fs').promises;
const path = require('path');
const nodemailer = require('nodemailer');
const WebSocket = require('ws');

// Initialize services
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const redis = Redis.createClient({ url: process.env.REDIS_URL });

// Prometheus metrics setup
const register = new prometheus.Registry();
prometheus.collectDefaultMetrics({ register });

// Custom metrics
const httpRequestDuration = new prometheus.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.1, 0.3, 0.5, 0.7, 1, 3, 5, 7, 10]
});

const httpRequestTotal = new prometheus.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});

const databaseConnections = new prometheus.Gauge({
  name: 'database_connections_active',
  help: 'Number of active database connections'
});

const redisConnections = new prometheus.Gauge({
  name: 'redis_connections_active',
  help: 'Number of active Redis connections'
});

const ticketMetrics = new prometheus.Gauge({
  name: 'tickets_by_status',
  help: 'Number of tickets by status',
  labelNames: ['status']
});

const responseTimeMetrics = new prometheus.Histogram({
  name: 'ticket_response_time_hours',
  help: 'Ticket response time in hours',
  buckets: [1, 4, 8, 24, 48, 72, 168]
});

const aiPredictionAccuracy = new prometheus.Gauge({
  name: 'ai_prediction_accuracy',
  help: 'AI prediction accuracy percentage',
  labelNames: ['model_type']
});

const errorRate = new prometheus.Counter({
  name: 'application_errors_total',
  help: 'Total number of application errors',
  labelNames: ['service', 'error_type']
});

const userSessions = new prometheus.Gauge({
  name: 'active_user_sessions',
  help: 'Number of active user sessions'
});

const memoryUsage = new prometheus.Gauge({
  name: 'memory_usage_bytes',
  help: 'Memory usage in bytes',
  labelNames: ['type']
});

const cpuUsage = new prometheus.Gauge({
  name: 'cpu_usage_percent',
  help: 'CPU usage percentage'
});

const diskUsage = new prometheus.Gauge({
  name: 'disk_usage_bytes',
  help: 'Disk usage in bytes',
  labelNames: ['mount_point']
});

// Register custom metrics
register.registerMetric(httpRequestDuration);
register.registerMetric(httpRequestTotal);
register.registerMetric(databaseConnections);
register.registerMetric(redisConnections);
register.registerMetric(ticketMetrics);
register.registerMetric(responseTimeMetrics);
register.registerMetric(aiPredictionAccuracy);
register.registerMetric(errorRate);
register.registerMetric(userSessions);
register.registerMetric(memoryUsage);
register.registerMetric(cpuUsage);
register.registerMetric(diskUsage);

// Enhanced logging configuration
const logFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.errors({ stack: true }),
  winston.format.json(),
  winston.format.metadata({ fillExcept: ['message', 'level', 'timestamp'] })
);

// Create logs directory if it doesn't exist
const ensureLogDirectory = async () => {
  const logDir = path.join(__dirname, '..', 'logs');
  try {
    await fs.access(logDir);
  } catch {
    await fs.mkdir(logDir, { recursive: true });
  }
};

// Initialize logger
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: logFormat,
  defaultMeta: { service: 'monitoring' },
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    }),
    new DailyRotateFile({
      filename: 'logs/application-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      zippedArchive: true,
      maxSize: '20m',
      maxFiles: '14d'
    }),
    new DailyRotateFile({
      filename: 'logs/error-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      level: 'error',
      zippedArchive: true,
      maxSize: '20m',
      maxFiles: '30d'
    })
  ]
});

// Health check configuration
const HEALTH_CHECKS = {
  database: {
    name: 'PostgreSQL Database',
    check: async () => {
      const client = await pool.connect();
      try {
        await client.query('SELECT 1');
        return { status: 'healthy', latency: Date.now() };
      } finally {
        client.release();
      }
    }
  },
  redis: {
    name: 'Redis Cache',
    check: async () => {
      const start = Date.now();
      await redis.ping();
      return { status: 'healthy', latency: Date.now() - start };
    }
  },
  diskSpace: {
    name: 'Disk Space',
    check: async () => {
      const stats = await fs.stat('/');
      const free = stats.free;
      const total = stats.size;
      const used = total - free;
      const usagePercent = (used / total) * 100;
      
      return {
        status: usagePercent > 90 ? 'unhealthy' : usagePercent > 80 ? 'warning' : 'healthy',
        free: free,
        total: total,
        usagePercent: usagePercent
      };
    }
  },
  memory: {
    name: 'Memory Usage',
    check: async () => {
      const totalMem = os.totalmem();
      const freeMem = os.freemem();
      const usedMem = totalMem - freeMem;
      const usagePercent = (usedMem / totalMem) * 100;
      
      return {
        status: usagePercent > 90 ? 'unhealthy' : usagePercent > 80 ? 'warning' : 'healthy',
        total: totalMem,
        used: usedMem,
        free: freeMem,
        usagePercent: usagePercent
      };
    }
  }
};

// Alert configuration
const ALERT_CONFIG = {
  email: {
    enabled: process.env.ALERT_EMAIL_ENABLED === 'true',
    smtp: {
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    },
    from: process.env.ALERT_FROM_EMAIL,
    to: process.env.ALERT_TO_EMAIL?.split(',') || []
  },
  webhook: {
    enabled: process.env.ALERT_WEBHOOK_ENABLED === 'true',
    url: process.env.ALERT_WEBHOOK_URL
  },
  thresholds: {
    errorRate: 10, // errors per minute
    responseTime: 5000, // milliseconds
    cpuUsage: 80, // percentage
    memoryUsage: 85, // percentage
    diskUsage: 90, // percentage
    databaseConnections: 80 // percentage of max connections
  }
};

// Initialize email transporter
let emailTransporter = null;
if (ALERT_CONFIG.email.enabled) {
  emailTransporter = nodemailer.createTransporter(ALERT_CONFIG.email.smtp);
}

// Express app for monitoring endpoints
const app = express();
app.use(express.json());

// Metrics collection middleware
const metricsMiddleware = (req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    const route = req.route?.path || req.path;
    
    httpRequestDuration
      .labels(req.method, route, res.statusCode)
      .observe(duration);
    
    httpRequestTotal
      .labels(req.method, route, res.statusCode)
      .inc();
  });
  
  next();
};

app.use(metricsMiddleware);

// Health check endpoint
app.get('/health', async (req, res) => {
  const healthResults = {};
  let overallStatus = 'healthy';
  
  for (const [key, check] of Object.entries(HEALTH_CHECKS)) {
    try {
      const result = await check.check();
      healthResults[key] = {
        name: check.name,
        ...result,
        timestamp: new Date().toISOString()
      };
      
      if (result.status === 'unhealthy') {
        overallStatus = 'unhealthy';
      } else if (result.status === 'warning' && overallStatus === 'healthy') {
        overallStatus = 'warning';
      }
    } catch (error) {
      healthResults[key] = {
        name: check.name,
        status: 'unhealthy',
        error: error.message,
        timestamp: new Date().toISOString()
      };
      overallStatus = 'unhealthy';
    }
  }
  
  const statusCode = overallStatus === 'healthy' ? 200 : 
                    overallStatus === 'warning' ? 200 : 503;
  
  res.status(statusCode).json({
    status: overallStatus,
    timestamp: new Date().toISOString(),
    checks: healthResults
  });
});

// Metrics endpoint for Prometheus
app.get('/metrics', async (req, res) => {
  try {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  } catch (error) {
    res.status(500).end(error.message);
  }
});

// System info endpoint
app.get('/system', async (req, res) => {
  try {
    const systemInfo = {
      hostname: os.hostname(),
      platform: os.platform(),
      arch: os.arch(),
      cpus: os.cpus().length,
      totalMemory: os.totalmem(),
      freeMemory: os.freemem(),
      uptime: os.uptime(),
      loadAverage: os.loadavg(),
      nodeVersion: process.version,
      pid: process.pid,
      timestamp: new Date().toISOString()
    };
    
    res.json(systemInfo);
  } catch (error) {
    logger.error('System info error:', error);
    res.status(500).json({ error: 'Failed to get system information' });
  }
});

// Logs endpoint with filtering
app.get('/logs', async (req, res) => {
  try {
    const { level = 'info', limit = 100, since } = req.query;
    const logFile = path.join(__dirname, '..', 'logs', 'application-' + new Date().toISOString().split('T')[0] + '.log');
    
    const logs = await fs.readFile(logFile, 'utf8');
    const logLines = logs.split('\n')
      .filter(line => line.trim())
      .map(line => {
        try {
          return JSON.parse(line);
        } catch {
          return { message: line, level: 'info', timestamp: new Date().toISOString() };
        }
      })
      .filter(log => {
        if (since) {
          const logTime = new Date(log.timestamp);
          const sinceTime = new Date(since);
          if (logTime < sinceTime) return false;
        }
        return true;
      })
      .slice(-limit);
    
    res.json({ logs: logLines, count: logLines.length });
  } catch (error) {
    logger.error('Logs retrieval error:', error);
    res.status(500).json({ error: 'Failed to retrieve logs' });
  }
});

// Performance metrics collection
const collectPerformanceMetrics = async () => {
  try {
    // Database metrics
    const dbResult = await pool.query(`
      SELECT 
        count(*) as total_connections,
        count(*) FILTER (WHERE state = 'active') as active_connections
      FROM pg_stat_activity
    `);
    
    databaseConnections.set(dbResult.rows[0].active_connections);
    
    // Ticket metrics
    const ticketResult = await pool.query(`
      SELECT status, COUNT(*) as count 
      FROM tickets 
      GROUP BY status
    `);
    
    ticketResult.rows.forEach(row => {
      ticketMetrics.labels(row.status).set(parseInt(row.count));
    });
    
    // Response time metrics
    const responseTimeResult = await pool.query(`
      SELECT 
        EXTRACT(EPOCH FROM (first_response_at - created_at))/3600 as response_hours
      FROM tickets 
      WHERE first_response_at IS NOT NULL 
        AND created_at > NOW() - INTERVAL '24 hours'
    `);
    
    responseTimeResult.rows.forEach(row => {
      responseTimeMetrics.observe(row.response_hours);
    });
    
    // Active sessions
    const sessionKeys = await redis.keys('session:*');
    userSessions.set(sessionKeys.length);
    
    // System metrics
    const memInfo = process.memoryUsage();
    memoryUsage.labels('rss').set(memInfo.rss);
    memoryUsage.labels('heapTotal').set(memInfo.heapTotal);
    memoryUsage.labels('heapUsed').set(memInfo.heapUsed);
    memoryUsage.labels('external').set(memInfo.external);
    
    // CPU usage (simplified)
    const cpuPercent = os.loadavg()[0] / os.cpus().length * 100;
    cpuUsage.set(cpuPercent);
    
  } catch (error) {
    logger.error('Performance metrics collection error:', error);
    errorRate.labels('monitoring', 'metrics_collection').inc();
  }
};

// Alert system
class AlertManager {
  constructor() {
    this.alertStates = new Map();
    this.cooldownPeriod = 5 * 60 * 1000; // 5 minutes
  }
  
  async checkAlerts() {
    try {
      await this.checkErrorRate();
      await this.checkSystemResources();
      await this.checkDatabaseHealth();
      await this.checkResponseTimes();
    } catch (error) {
      logger.error('Alert checking error:', error);
    }
  }
  
  async checkErrorRate() {
    const errorCount = await this.getErrorCount();
    if (errorCount > ALERT_CONFIG.thresholds.errorRate) {
      await this.sendAlert('high_error_rate', {
        message: `High error rate detected: ${errorCount} errors per minute`,
        severity: 'critical',
        metric: 'error_rate',
        value: errorCount,
        threshold: ALERT_CONFIG.thresholds.errorRate
      });
    }
  }
  
  async checkSystemResources() {
    const memUsage = (process.memoryUsage().heapUsed / process.memoryUsage().heapTotal) * 100;
    const cpuPercent = os.loadavg()[0] / os.cpus().length * 100;
    
    if (memUsage > ALERT_CONFIG.thresholds.memoryUsage) {
      await this.sendAlert('high_memory_usage', {
        message: `High memory usage: ${memUsage.toFixed(2)}%`,
        severity: 'warning',
        metric: 'memory_usage',
        value: memUsage,
        threshold: ALERT_CONFIG.thresholds.memoryUsage
      });
    }
    
    if (cpuPercent > ALERT_CONFIG.thresholds.cpuUsage) {
      await this.sendAlert('high_cpu_usage', {
        message: `High CPU usage: ${cpuPercent.toFixed(2)}%`,
        severity: 'warning',
        metric: 'cpu_usage',
        value: cpuPercent,
        threshold: ALERT_CONFIG.thresholds.cpuUsage
      });
    }
  }
  
  async checkDatabaseHealth() {
    try {
      const start = Date.now();
      await pool.query('SELECT 1');
      const latency = Date.now() - start;
      
      if (latency > 1000) { // 1 second
        await this.sendAlert('database_slow', {
          message: `Database query latency is high: ${latency}ms`,
          severity: 'warning',
          metric: 'database_latency',
          value: latency,
          threshold: 1000
        });
      }
    } catch (error) {
      await this.sendAlert('database_error', {
        message: `Database connection error: ${error.message}`,
        severity: 'critical',
        metric: 'database_health',
        error: error.message
      });
    }
  }
  
  async checkResponseTimes() {
    // This would typically check average response times from metrics
    const avgResponseTime = await this.getAverageResponseTime();
    if (avgResponseTime > ALERT_CONFIG.thresholds.responseTime) {
      await this.sendAlert('slow_response_time', {
        message: `Average response time is high: ${avgResponseTime}ms`,
        severity: 'warning',
        metric: 'response_time',
        value: avgResponseTime,
        threshold: ALERT_CONFIG.thresholds.responseTime
      });
    }
  }
  
  async sendAlert(alertKey, alertData) {
    const now = Date.now();
    const lastAlert = this.alertStates.get(alertKey);
    
    // Check cooldown period
    if (lastAlert && (now - lastAlert) < this.cooldownPeriod) {
      return;
    }
    
    this.alertStates.set(alertKey, now);
    
    const alert = {
      ...alertData,
      alertKey,
      timestamp: new Date().toISOString(),
      hostname: os.hostname()
    };
    
    logger.error('ALERT:', alert);
    
    // Send email alert
    if (ALERT_CONFIG.email.enabled && emailTransporter) {
      try {
        await emailTransporter.sendMail({
          from: ALERT_CONFIG.email.from,
          to: ALERT_CONFIG.email.to,
          subject: `FixiDesk Alert: ${alertData.message}`,
          html: this.generateAlertEmail(alert)
        });
      } catch (error) {
        logger.error('Email alert failed:', error);
      }
    }
    
    // Send webhook alert
    if (ALERT_CONFIG.webhook.enabled) {
      try {
        const fetch = require('node-fetch');
        await fetch(ALERT_CONFIG.webhook.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(alert)
        });
      } catch (error) {
        logger.error('Webhook alert failed:', error);
      }
    }
    
    // Store alert in database
    try {
      await pool.query(
        'INSERT INTO system_alerts (alert_key, severity, message, details, created_at) VALUES ($1, $2, $3, $4, NOW())',
        [alertKey, alertData.severity, alertData.message, JSON.stringify(alertData)]
      );
    } catch (error) {
      logger.error('Failed to store alert in database:', error);
    }
  }
  
  generateAlertEmail(alert) {
    return `
      <h2>FixiDesk System Alert</h2>
      <p><strong>Severity:</strong> ${alert.severity}</p>
      <p><strong>Message:</strong> ${alert.message}</p>
      <p><strong>Hostname:</strong> ${alert.hostname}</p>
      <p><strong>Time:</strong> ${alert.timestamp}</p>
      ${alert.metric ? `<p><strong>Metric:</strong> ${alert.metric}</p>` : ''}
      ${alert.value ? `<p><strong>Current Value:</strong> ${alert.value}</p>` : ''}
      ${alert.threshold ? `<p><strong>Threshold:</strong> ${alert.threshold}</p>` : ''}
      <p><em>This is an automated alert from the FixiDesk monitoring system.</em></p>
    `;
  }
  
  async getErrorCount() {
    // Get error count from the last minute
    try {
      const result = await pool.query(`
        SELECT COUNT(*) as error_count 
        FROM audit_logs 
        WHERE action LIKE '%error%' 
          AND created_at > NOW() - INTERVAL '1 minute'
      `);
      return parseInt(result.rows[0].error_count);
    } catch (error) {
      return 0;
    }
  }
  
  async getAverageResponseTime() {
    // This would typically be calculated from request metrics
    // For now, return a mock value
    return Math.random() * 2000;
  }
}

// Initialize alert manager
const alertManager = new AlertManager();

// WebSocket server for real-time monitoring
const wss = new WebSocket.Server({ port: process.env.MONITORING_WS_PORT || 8081 });

wss.on('connection', (ws) => {
  logger.info('Monitoring WebSocket client connected');
  
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      if (data.type === 'subscribe') {
        ws.subscriptions = data.metrics || [];
      }
    } catch (error) {
      logger.error('WebSocket message error:', error);
    }
  });
  
  ws.on('close', () => {
    logger.info('Monitoring WebSocket client disconnected');
  });
});

// Broadcast metrics to WebSocket clients
const broadcastMetrics = async () => {
  if (wss.clients.size === 0) return;
  
  try {
    const metrics = await register.metrics();
    const metricsData = {
      type: 'metrics',
      data: metrics,
      timestamp: new Date().toISOString()
    };
    
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify(metricsData));
      }
    });
  } catch (error) {
    logger.error('Metrics broadcast error:', error);
  }
};

// Scheduled tasks
const startScheduledTasks = () => {
  // Collect performance metrics every 30 seconds
  setInterval(collectPerformanceMetrics, 30000);
  
  // Check alerts every minute
  setInterval(() => alertManager.checkAlerts(), 60000);
  
  // Broadcast metrics every 10 seconds
  setInterval(broadcastMetrics, 10000);
  
  // Clean up old logs every hour
  setInterval(async () => {
    try {
      const logsDir = path.join(__dirname, '..', 'logs');
      const files = await fs.readdir(logsDir);
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - 30); // Keep logs for 30 days
      
      for (const file of files) {
        const filePath = path.join(logsDir, file);
        const stats = await fs.stat(filePath);
        
        if (stats.mtime < cutoffDate) {
          await fs.unlink(filePath);
          logger.info(`Deleted old log file: ${file}`);
        }
      }
    } catch (error) {
      logger.error('Log cleanup error:', error);
    }
  }, 60 * 60 * 1000); // Every hour
};

// Graceful shutdown
const gracefulShutdown = () => {
  logger.info('Shutting down monitoring service...');
  
  wss.close(() => {
    logger.info('WebSocket server closed');
  });
  
  pool.end(() => {
    logger.info('Database pool closed');
  });
  
  redis.quit(() => {
    logger.info('Redis connection closed');
  });
  
  process.exit(0);
};

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

// Start the monitoring service
const startMonitoringService = async () => {
  try {
    await ensureLogDirectory();
    
    const port = process.env.MONITORING_PORT || 3001;
    app.listen(port, () => {
      logger.info(`Monitoring service started on port ${port}`);
    });
    
    startScheduledTasks();
    
    // Initial metrics collection
    await collectPerformanceMetrics();
    
    logger.info('Monitoring service fully initialized');
    
  } catch (error) {
    logger.error('Failed to start monitoring service:', error);
    process.exit(1);
  }
};

// Export for use as a module
module.exports = {
  app,
  logger,
  alertManager,
  collectPerformanceMetrics,
  startMonitoringService,
  register
};

// Start service if run directly
if (require.main === module) {
  startMonitoringService();
}
