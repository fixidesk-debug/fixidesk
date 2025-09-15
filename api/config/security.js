const rateLimit = require('express-rate-limit');

// Security configuration for production environment
const securityConfig = {
  // Password policy requirements
  passwordPolicy: {
    minLength: 12,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSpecialChars: true,
    maxAge: 90 * 24 * 60 * 60 * 1000, // 90 days in milliseconds
    preventReuse: 12 // Prevent reusing last 12 passwords
  },

  // Session configuration
  session: {
    timeout: parseInt(process.env.SESSION_TIMEOUT) || 86400, // 24 hours default
    refreshThreshold: 1800, // Refresh token if expires in 30 minutes
    maxConcurrentSessions: 5, // Max concurrent sessions per user
    secureCookies: process.env.NODE_ENV === 'production',
    sameSite: 'strict'
  },

  // Rate limiting configurations
  rateLimits: {
    global: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 1000, // requests per window
      message: {
        error: 'Too many requests from this IP, please try again later.',
        code: 'GLOBAL_RATE_LIMIT_EXCEEDED'
      }
    },
    auth: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 5, // auth attempts per window
      message: {
        error: 'Too many authentication attempts, please try again later.',
        code: 'AUTH_RATE_LIMIT_EXCEEDED'
      }
    },
    login: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 3, // login attempts per window
      message: {
        error: 'Too many login attempts, please try again later.',
        code: 'LOGIN_RATE_LIMIT_EXCEEDED'
      }
    },
    api: {
      windowMs: 1 * 60 * 1000, // 1 minute
      max: 100, // API requests per window
      message: {
        error: 'API rate limit exceeded, please slow down.',
        code: 'API_RATE_LIMIT_EXCEEDED'
      }
    }
  },

  // CORS configuration
  cors: {
    allowedOrigins: [
      'http://localhost:3000',
      'http://localhost:5173',
      'http://localhost:8080',
      'https://www.fixidesk.help',
      'https://fixidesk.help',
      'https://api.fixidesk.help'
    ],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'X-Request-ID',
      'X-API-Key',
      'X-Client-Version'
    ],
    exposedHeaders: ['X-Request-ID', 'X-Rate-Limit-Remaining'],
    maxAge: 86400 // 24 hours
  },

  // Content Security Policy
  csp: {
    directives: {
      defaultSrc: ["'self'"],
      connectSrc: [
        "'self'",
        "https://*.supabase.co",
        "wss://*.supabase.co",
        "https://api.fixidesk.help",
        ...(process.env.NODE_ENV === 'development' ? ["http://localhost:8080"] : [])
      ],
      scriptSrc: [
        "'self'",
        "'unsafe-inline'", // Only for development
        ...(process.env.NODE_ENV === 'development' ? ["'unsafe-eval'"] : []),
        "data:"
      ],
      scriptSrcElem: ["'self'", "'unsafe-inline'", "data:"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      imgSrc: ["'self'", "data:", "https:", "blob:"],
      fontSrc: ["'self'", "https:", "data:", "https://fonts.gstatic.com"],
      frameSrc: ["'none'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      ...(process.env.NODE_ENV === 'production' && { upgradeInsecureRequests: [] })
    }
  },

  // Helmet security headers
  helmet: {
    crossOriginEmbedderPolicy: false,
    hsts: {
      maxAge: 31536000, // 1 year
      includeSubDomains: true,
      preload: true
    },
    noSniff: true,
    xssFilter: true,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    frameguard: { action: 'deny' }
  },

  // Audit logging configuration
  audit: {
    enabledEvents: [
      'LOGIN',
      'LOGOUT',
      'REGISTER',
      'PASSWORD_CHANGE',
      'PROFILE_UPDATE',
      'TOKEN_REFRESH',
      'ADMIN_ACTION',
      'FAILED_AUTH',
      'RATE_LIMIT_EXCEEDED'
    ],
    logLevel: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
    includeIpAddress: true,
    includeUserAgent: true,
    retentionDays: 90
  },

  // JWT configuration
  jwt: {
    algorithm: 'HS256',
    expiresIn: '1h',
    refreshExpiresIn: '7d',
    issuer: 'fixidesk-api',
    audience: 'fixidesk-app'
  },

  // Account lockout policy
  accountLockout: {
    maxAttempts: parseInt(process.env.MAX_LOGIN_ATTEMPTS) || 5,
    lockoutDuration: 30 * 60 * 1000, // 30 minutes
    resetAfter: 24 * 60 * 60 * 1000 // 24 hours
  }
};

// Create rate limiter instances
const createRateLimiter = (config) => {
  return rateLimit({
    windowMs: config.windowMs,
    max: config.max,
    message: config.message,
    standardHeaders: true,
    legacyHeaders: false,
    trustProxy: true
  });
};

// Export configured rate limiters
const rateLimiters = {
  global: createRateLimiter(securityConfig.rateLimits.global),
  auth: createRateLimiter(securityConfig.rateLimits.auth),
  login: createRateLimiter(securityConfig.rateLimits.login),
  api: createRateLimiter(securityConfig.rateLimits.api)
};

module.exports = {
  securityConfig,
  rateLimiters
};
