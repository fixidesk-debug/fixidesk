const { Pool } = require('pg');
const Redis = require('redis');
const winston = require('winston');

// Initialize connections
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const redis = Redis.createClient({ url: process.env.REDIS_URL });

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [new winston.transports.Console()]
});

// Enhanced rate limiting middleware with tenant-aware limits
class RateLimitMiddleware {
  constructor(options = {}) {
    this.defaultLimits = {
      requests_per_minute: 60,
      requests_per_hour: 1000,
      requests_per_day: 10000,
      burst_limit: 100
    };
    this.options = { ...this.defaultLimits, ...options };
  }

  // Main rate limiting middleware
  middleware() {
    return async (req, res, next) => {
      try {
        const customerId = this.extractCustomerId(req);
        const endpoint = this.normalizeEndpoint(req.path);
        const method = req.method;

        // Skip rate limiting for health checks and webhooks
        if (this.shouldSkipRateLimit(endpoint)) {
          return next();
        }

        // Check rate limits
        const rateLimitResult = await this.checkRateLimit(customerId, endpoint, method);
        
        if (!rateLimitResult.allowed) {
          return this.handleRateLimitExceeded(res, rateLimitResult);
        }

        // Record the request
        await this.recordRequest(customerId, endpoint, method);

        // Add rate limit headers
        this.addRateLimitHeaders(res, rateLimitResult);

        next();
      } catch (error) {
        logger.error('Rate limit middleware error:', error);
        // Continue on error to avoid blocking requests
        next();
      }
    };
  }

  // Extract customer ID from request
  extractCustomerId(req) {
    return req.user?.customerId || 
           req.headers['x-customer-id'] || 
           req.query.customer_id ||
           'anonymous';
  }

  // Normalize endpoint for consistent matching
  normalizeEndpoint(path) {
    // Remove query parameters and normalize path
    const cleanPath = path.split('?')[0];
    
    // Replace dynamic segments with wildcards
    return cleanPath
      .replace(/\/\d+/g, '/:id')
      .replace(/\/[a-f0-9-]{36}/g, '/:uuid')
      .replace(/\/[a-f0-9]{24}/g, '/:objectid');
  }

  // Check if endpoint should skip rate limiting
  shouldSkipRateLimit(endpoint) {
    const skipPatterns = [
      '/health',
      '/metrics',
      '/api/billing/webhook',
      '/favicon.ico'
    ];
    
    return skipPatterns.some(pattern => endpoint.startsWith(pattern));
  }

  // Check rate limits using database function
  async checkRateLimit(customerId, endpoint, method) {
    try {
      const result = await pool.query(
        'SELECT check_rate_limit($1, $2, $3) as check_result',
        [customerId, endpoint, method]
      );

      return result.rows[0].check_result;
    } catch (error) {
      logger.error('Database rate limit check failed:', error);
      
      // Fallback to Redis-based rate limiting
      return await this.fallbackRateLimit(customerId, endpoint, method);
    }
  }

  // Fallback Redis-based rate limiting
  async fallbackRateLimit(customerId, endpoint, method) {
    const key = `rate_limit:${customerId}:${endpoint}:${method}`;
    const now = Date.now();
    const windowStart = Math.floor(now / 60000) * 60000; // 1-minute window

    try {
      const current = await redis.get(`${key}:${windowStart}`);
      const count = parseInt(current) || 0;

      if (count >= this.options.requests_per_minute) {
        return {
          allowed: false,
          reason: 'Minute limit exceeded (fallback)',
          limit: this.options.requests_per_minute,
          current: count,
          reset_time: windowStart + 60000
        };
      }

      return {
        allowed: true,
        remaining: this.options.requests_per_minute - count - 1,
        reset_time: windowStart + 60000
      };
    } catch (error) {
      logger.error('Redis fallback rate limit failed:', error);
      // Allow request if both database and Redis fail
      return { allowed: true, reason: 'Rate limiting unavailable' };
    }
  }

  // Record request in database
  async recordRequest(customerId, endpoint, method) {
    try {
      await pool.query(
        'SELECT record_rate_limit_usage($1, $2, $3)',
        [customerId, endpoint, method]
      );
    } catch (error) {
      // Fallback to Redis
      await this.recordRequestRedis(customerId, endpoint, method);
    }
  }

  // Fallback Redis request recording
  async recordRequestRedis(customerId, endpoint, method) {
    try {
      const key = `rate_limit:${customerId}:${endpoint}:${method}`;
      const now = Date.now();
      const windowStart = Math.floor(now / 60000) * 60000;
      
      await redis.incr(`${key}:${windowStart}`);
      await redis.expire(`${key}:${windowStart}`, 300); // 5 minutes TTL
    } catch (error) {
      logger.error('Redis request recording failed:', error);
    }
  }

  // Handle rate limit exceeded
  handleRateLimitExceeded(res, rateLimitResult) {
    const retryAfter = Math.ceil((rateLimitResult.reset_time - Date.now()) / 1000);
    
    res.set({
      'X-RateLimit-Limit': rateLimitResult.limit,
      'X-RateLimit-Remaining': 0,
      'X-RateLimit-Reset': Math.ceil(rateLimitResult.reset_time / 1000),
      'Retry-After': retryAfter
    });

    return res.status(429).json({
      error: 'Rate limit exceeded',
      message: rateLimitResult.reason,
      limit: rateLimitResult.limit,
      current: rateLimitResult.current,
      retry_after: retryAfter
    });
  }

  // Add rate limit headers to response
  addRateLimitHeaders(res, rateLimitResult) {
    if (rateLimitResult.remaining !== undefined) {
      res.set({
        'X-RateLimit-Remaining': rateLimitResult.remaining,
        'X-RateLimit-Reset': Math.ceil(rateLimitResult.reset_time / 1000)
      });
    }
  }

  // Create tenant-specific rate limiter
  static forTenant(tenantId, customLimits = {}) {
    return new RateLimitMiddleware({
      tenant_id: tenantId,
      ...customLimits
    });
  }

  // Create endpoint-specific rate limiter
  static forEndpoint(endpoint, limits = {}) {
    const middleware = new RateLimitMiddleware(limits);
    
    return (req, res, next) => {
      if (middleware.normalizeEndpoint(req.path) === endpoint) {
        return middleware.middleware()(req, res, next);
      }
      next();
    };
  }
}

// Usage tracking middleware
class UsageTrackingMiddleware {
  static track(metricName, options = {}) {
    return async (req, res, next) => {
      try {
        const customerId = req.user?.customerId || req.headers['x-customer-id'];
        
        if (!customerId) {
          return next();
        }

        // Record usage after request completes
        res.on('finish', async () => {
          try {
            const quantity = options.quantityExtractor ? 
              options.quantityExtractor(req, res) : 1;
            
            const metadata = {
              endpoint: req.path,
              method: req.method,
              status_code: res.statusCode,
              user_agent: req.get('User-Agent'),
              ...options.metadata
            };

            await pool.query(
              'SELECT record_usage($1, $2, $3, $4)',
              [customerId, metricName, quantity, JSON.stringify(metadata)]
            );
          } catch (error) {
            logger.error('Usage tracking error:', error);
          }
        });

        next();
      } catch (error) {
        logger.error('Usage tracking middleware error:', error);
        next();
      }
    };
  }

  // Track API calls
  static trackAPICall() {
    return this.track('api_calls');
  }

  // Track data transfer
  static trackDataTransfer() {
    return this.track('data_transfer', {
      quantityExtractor: (req, res) => {
        const contentLength = res.get('Content-Length');
        return contentLength ? parseInt(contentLength) : 0;
      }
    });
  }

  // Track AI requests
  static trackAIRequest() {
    return this.track('ai_requests');
  }

  // Track storage usage
  static trackStorageUsage(sizeExtractor) {
    return this.track('storage_usage', {
      quantityExtractor: sizeExtractor
    });
  }
}

// Subscription validation middleware
class SubscriptionMiddleware {
  static requireActiveSubscription() {
    return async (req, res, next) => {
      try {
        const customerId = req.user?.customerId || req.headers['x-customer-id'];
        
        if (!customerId) {
          return res.status(401).json({ error: 'Customer ID required' });
        }

        const result = await pool.query(
          'SELECT * FROM get_customer_subscription($1)',
          [customerId]
        );

        if (result.rows.length === 0) {
          return res.status(402).json({ 
            error: 'No active subscription',
            message: 'Please subscribe to a plan to access this feature'
          });
        }

        const subscription = result.rows[0];
        
        if (subscription.status !== 'active') {
          return res.status(402).json({
            error: 'Subscription inactive',
            status: subscription.status,
            message: 'Your subscription is not active'
          });
        }

        // Check if subscription has expired
        if (new Date(subscription.current_period_end) < new Date()) {
          return res.status(402).json({
            error: 'Subscription expired',
            expired_at: subscription.current_period_end,
            message: 'Your subscription has expired'
          });
        }

        req.subscription = subscription;
        next();
      } catch (error) {
        logger.error('Subscription validation error:', error);
        res.status(500).json({ error: 'Subscription validation failed' });
      }
    };
  }

  // Require specific plan features
  static requireFeature(featureName) {
    return (req, res, next) => {
      const subscription = req.subscription;
      
      if (!subscription || !subscription.features || !subscription.features[featureName]) {
        return res.status(403).json({
          error: 'Feature not available',
          feature: featureName,
          message: `Your plan does not include ${featureName}. Please upgrade your subscription.`
        });
      }

      next();
    };
  }

  // Check usage limits
  static checkUsageLimit(metricName) {
    return async (req, res, next) => {
      try {
        const customerId = req.user?.customerId || req.headers['x-customer-id'];
        const subscription = req.subscription;

        if (!subscription || !subscription.limits) {
          return next();
        }

        const limit = subscription.limits[metricName];
        if (limit === undefined || limit === -1) {
          return next(); // No limit or unlimited
        }

        // Get current usage
        const usageResult = await pool.query(
          'SELECT get_usage_summary($1) as usage_summary',
          [customerId]
        );

        const usage = usageResult.rows[0].usage_summary.usage || {};
        const currentUsage = usage[metricName] || 0;

        if (currentUsage >= limit) {
          return res.status(429).json({
            error: 'Usage limit exceeded',
            metric: metricName,
            limit: limit,
            current: currentUsage,
            message: `You have reached your ${metricName} limit for this billing period`
          });
        }

        next();
      } catch (error) {
        logger.error('Usage limit check error:', error);
        next(); // Continue on error
      }
    };
  }
}

module.exports = {
  RateLimitMiddleware,
  UsageTrackingMiddleware,
  SubscriptionMiddleware
};
