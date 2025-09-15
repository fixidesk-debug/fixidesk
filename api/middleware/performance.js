const compression = require('compression');
const { logger } = require('./logger');

// Response compression middleware
const compressionMiddleware = compression({
  filter: (req, res) => {
    if (req.headers['x-no-compression']) {
      return false;
    }
    return compression.filter(req, res);
  },
  threshold: 1024, // Only compress responses larger than 1KB
  level: 6, // Balanced compression level
  memLevel: 8
});

// Response caching middleware for static content
const cacheMiddleware = (duration = 3600) => {
  return (req, res, next) => {
    if (req.method === 'GET') {
      res.set('Cache-Control', `public, max-age=${duration}`);
    }
    next();
  };
};

// Performance monitoring middleware
const performanceMiddleware = (req, res, next) => {
  const start = process.hrtime.bigint();
  
  res.on('finish', () => {
    const end = process.hrtime.bigint();
    const duration = Number(end - start) / 1000000; // Convert to milliseconds
    
    // Log slow requests
    if (duration > 1000) { // Log requests taking more than 1 second
      logger.warn('Slow request detected', {
        correlationId: req.correlationId,
        method: req.method,
        url: req.url,
        duration: `${duration.toFixed(2)}ms`,
        statusCode: res.statusCode
      });
    }
    
    // Set performance header
    res.set('X-Response-Time', `${duration.toFixed(2)}ms`);
  });
  
  next();
};

// Memory usage monitoring
const memoryMonitor = () => {
  setInterval(() => {
    const memUsage = process.memoryUsage();
    const memoryMB = {
      rss: Math.round(memUsage.rss / 1024 / 1024),
      heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024),
      heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024),
      external: Math.round(memUsage.external / 1024 / 1024)
    };
    
    // Log memory usage if heap usage is high
    if (memoryMB.heapUsed > 400) { // Alert if heap usage > 400MB
      logger.warn('High memory usage detected', {
        memory: memoryMB,
        uptime: process.uptime()
      });
    }
  }, 60000); // Check every minute
};

// Request timeout middleware
const timeoutMiddleware = (timeout = 30000) => {
  return (req, res, next) => {
    req.setTimeout(timeout, () => {
      logger.error('Request timeout', {
        correlationId: req.correlationId,
        method: req.method,
        url: req.url,
        timeout: `${timeout}ms`
      });
      
      if (!res.headersSent) {
        res.status(408).json({
          error: 'Request timeout',
          code: 'REQUEST_TIMEOUT'
        });
      }
    });
    
    next();
  };
};

module.exports = {
  compressionMiddleware,
  cacheMiddleware,
  performanceMiddleware,
  memoryMonitor,
  timeoutMiddleware
};
