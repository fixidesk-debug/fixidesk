const rateLimit = require('express-rate-limit');
const slowDown = require('express-slow-down');
const helmet = require('helmet');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const validator = require('validator');
const xss = require('xss');
const Redis = require('redis');
const { Pool } = require('pg');
const winston = require('winston');

// Initialize services
const redis = Redis.createClient({ url: process.env.REDIS_URL });
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'security' },
  transports: [
    new winston.transports.File({ filename: 'logs/security.log' }),
    new winston.transports.Console()
  ]
});

// Security configuration
const SECURITY_CONFIG = {
  JWT_SECRET: process.env.JWT_SECRET || crypto.randomBytes(64).toString('hex'),
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || crypto.randomBytes(64).toString('hex'),
  JWT_EXPIRES_IN: '15m',
  JWT_REFRESH_EXPIRES_IN: '7d',
  BCRYPT_ROUNDS: 12,
  MAX_LOGIN_ATTEMPTS: 5,
  LOCKOUT_TIME: 15 * 60 * 1000, // 15 minutes
  PASSWORD_MIN_LENGTH: 8,
  SESSION_TIMEOUT: 24 * 60 * 60 * 1000, // 24 hours
  CSRF_SECRET: process.env.CSRF_SECRET || crypto.randomBytes(32).toString('hex')
};

// Enhanced helmet configuration
const helmetConfig = {
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      scriptSrc: ["'self'", "'unsafe-eval'"], // Remove unsafe-eval in production
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "https:", "blob:"],
      connectSrc: ["'self'", "wss:", "ws:"],
      mediaSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: []
    }
  },
  crossOriginEmbedderPolicy: false, // Disable for development
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  },
  noSniff: true,
  xssFilter: true,
  referrerPolicy: { policy: "strict-origin-when-cross-origin" }
};

// Rate limiting configurations
const createRateLimiter = (windowMs, max, message) => rateLimit({
  windowMs,
  max,
  message: { error: message },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logger.warn(`Rate limit exceeded for IP: ${req.ip}, endpoint: ${req.path}`);
    res.status(429).json({ error: message });
  }
});

// Different rate limits for different endpoints
const rateLimiters = {
  general: createRateLimiter(15 * 60 * 1000, 100, 'Too many requests'),
  auth: createRateLimiter(15 * 60 * 1000, 5, 'Too many authentication attempts'),
  api: createRateLimiter(60 * 1000, 60, 'API rate limit exceeded'),
  upload: createRateLimiter(60 * 1000, 10, 'Upload rate limit exceeded')
};

// Progressive delay for repeated requests
const speedLimiter = slowDown({
  windowMs: 15 * 60 * 1000,
  delayAfter: 50,
  delayMs: 500,
  maxDelayMs: 20000
});

// Input validation and sanitization
class InputValidator {
  static sanitizeString(input, maxLength = 1000) {
    if (!input || typeof input !== 'string') return '';
    return xss(validator.escape(input.slice(0, maxLength)));
  }

  static validateEmail(email) {
    return validator.isEmail(email) && email.length <= 254;
  }

  static validatePassword(password) {
    if (!password || password.length < SECURITY_CONFIG.PASSWORD_MIN_LENGTH) {
      return { valid: false, message: 'Password too short' };
    }
    
    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasNumbers = /\d/.test(password);
    const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);
    
    if (!hasUpperCase || !hasLowerCase || !hasNumbers || !hasSpecialChar) {
      return { 
        valid: false, 
        message: 'Password must contain uppercase, lowercase, number, and special character' 
      };
    }
    
    return { valid: true };
  }

  static validateUUID(uuid) {
    return validator.isUUID(uuid);
  }

  static sanitizeObject(obj, allowedFields) {
    const sanitized = {};
    allowedFields.forEach(field => {
      if (obj[field] !== undefined) {
        if (typeof obj[field] === 'string') {
          sanitized[field] = this.sanitizeString(obj[field]);
        } else {
          sanitized[field] = obj[field];
        }
      }
    });
    return sanitized;
  }
}

// Authentication middleware
class AuthMiddleware {
  static async authenticateToken(req, res, next) {
    try {
      const authHeader = req.headers['authorization'];
      const token = authHeader && authHeader.split(' ')[1];

      if (!token) {
        return res.status(401).json({ error: 'Access token required' });
      }

      // Check if token is blacklisted
      const isBlacklisted = await redis.get(`blacklist:${token}`);
      if (isBlacklisted) {
        return res.status(401).json({ error: 'Token has been revoked' });
      }

      // Verify token
      const decoded = jwt.verify(token, SECURITY_CONFIG.JWT_SECRET);
      
      // Check if user still exists and is active
      const userQuery = 'SELECT id, email, role, active, locked_until FROM users WHERE id = $1';
      const userResult = await pool.query(userQuery, [decoded.userId]);
      
      if (userResult.rows.length === 0) {
        return res.status(401).json({ error: 'User not found' });
      }

      const user = userResult.rows[0];
      
      if (!user.active) {
        return res.status(401).json({ error: 'Account is disabled' });
      }

      if (user.locked_until && new Date(user.locked_until) > new Date()) {
        return res.status(423).json({ error: 'Account is temporarily locked' });
      }

      // Update last activity
      await redis.setEx(`user_activity:${user.id}`, 3600, new Date().toISOString());

      req.user = { ...decoded, ...user };
      next();
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        return res.status(401).json({ error: 'Token expired' });
      }
      
      logger.error('Token verification failed:', error);
      return res.status(403).json({ error: 'Invalid token' });
    }
  }

  static requireRole(roles) {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (!roles.includes(req.user.role)) {
        logger.warn(`Unauthorized access attempt by user ${req.user.email} to ${req.path}`);
        return res.status(403).json({ error: 'Insufficient permissions' });
      }

      next();
    };
  }

  static async requireTwoFactor(req, res, next) {
    try {
      const user = req.user;
      
      if (!user.two_factor_enabled) {
        return next(); // Skip if 2FA not enabled
      }

      const token = req.headers['x-2fa-token'];
      if (!token) {
        return res.status(401).json({ error: '2FA token required' });
      }

      const userQuery = 'SELECT two_factor_secret FROM users WHERE id = $1';
      const result = await pool.query(userQuery, [user.userId]);
      
      if (result.rows.length === 0) {
        return res.status(401).json({ error: 'User not found' });
      }

      const secret = result.rows[0].two_factor_secret;
      const verified = speakeasy.totp.verify({
        secret: secret,
        encoding: 'base32',
        token: token,
        window: 2
      });

      if (!verified) {
        logger.warn(`Invalid 2FA attempt for user ${user.email}`);
        return res.status(401).json({ error: 'Invalid 2FA token' });
      }

      next();
    } catch (error) {
      logger.error('2FA verification error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
}

// Session management
class SessionManager {
  static async createSession(userId, userAgent, ipAddress) {
    const sessionId = crypto.randomUUID();
    const sessionData = {
      userId,
      userAgent,
      ipAddress,
      createdAt: new Date().toISOString(),
      lastActivity: new Date().toISOString()
    };

    await redis.setEx(
      `session:${sessionId}`, 
      SECURITY_CONFIG.SESSION_TIMEOUT / 1000, 
      JSON.stringify(sessionData)
    );

    return sessionId;
  }

  static async validateSession(sessionId) {
    const sessionData = await redis.get(`session:${sessionId}`);
    if (!sessionData) return null;

    const session = JSON.parse(sessionData);
    
    // Update last activity
    session.lastActivity = new Date().toISOString();
    await redis.setEx(
      `session:${sessionId}`, 
      SECURITY_CONFIG.SESSION_TIMEOUT / 1000, 
      JSON.stringify(session)
    );

    return session;
  }

  static async destroySession(sessionId) {
    await redis.del(`session:${sessionId}`);
  }

  static async destroyAllUserSessions(userId) {
    const pattern = `session:*`;
    const keys = await redis.keys(pattern);
    
    for (const key of keys) {
      const sessionData = await redis.get(key);
      if (sessionData) {
        const session = JSON.parse(sessionData);
        if (session.userId === userId) {
          await redis.del(key);
        }
      }
    }
  }
}

// Brute force protection
class BruteForceProtection {
  static async recordFailedAttempt(identifier, type = 'login') {
    const key = `failed_attempts:${type}:${identifier}`;
    const attempts = await redis.incr(key);
    await redis.expire(key, SECURITY_CONFIG.LOCKOUT_TIME / 1000);
    
    if (attempts >= SECURITY_CONFIG.MAX_LOGIN_ATTEMPTS) {
      await this.lockAccount(identifier, type);
      logger.warn(`Account locked due to failed attempts: ${identifier}`);
    }
    
    return attempts;
  }

  static async lockAccount(identifier, type = 'login') {
    const lockKey = `locked:${type}:${identifier}`;
    await redis.setEx(lockKey, SECURITY_CONFIG.LOCKOUT_TIME / 1000, 'true');
    
    // Update database if it's a user login
    if (type === 'login') {
      const lockUntil = new Date(Date.now() + SECURITY_CONFIG.LOCKOUT_TIME);
      await pool.query(
        'UPDATE users SET locked_until = $1, failed_login_attempts = failed_login_attempts + 1 WHERE email = $2',
        [lockUntil, identifier]
      );
    }
  }

  static async isLocked(identifier, type = 'login') {
    const lockKey = `locked:${type}:${identifier}`;
    return await redis.exists(lockKey);
  }

  static async clearFailedAttempts(identifier, type = 'login') {
    const key = `failed_attempts:${type}:${identifier}`;
    await redis.del(key);
    
    if (type === 'login') {
      await pool.query(
        'UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE email = $1',
        [identifier]
      );
    }
  }
}

// CSRF protection
class CSRFProtection {
  static generateToken() {
    return crypto.randomBytes(32).toString('hex');
  }

  static async validateToken(req, res, next) {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      return next();
    }

    const token = req.headers['x-csrf-token'] || req.body._csrf;
    const sessionToken = req.session?.csrfToken;

    if (!token || !sessionToken || token !== sessionToken) {
      logger.warn(`CSRF token validation failed for ${req.ip}`);
      return res.status(403).json({ error: 'Invalid CSRF token' });
    }

    next();
  }

  static middleware(req, res, next) {
    if (!req.session.csrfToken) {
      req.session.csrfToken = this.generateToken();
    }
    
    res.locals.csrfToken = req.session.csrfToken;
    next();
  }
}

// Security headers middleware
const securityHeaders = (req, res, next) => {
  // Remove server information
  res.removeHeader('X-Powered-By');
  
  // Add security headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  
  // HSTS for HTTPS
  if (req.secure) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }
  
  next();
};

// Request logging and monitoring
const securityLogger = (req, res, next) => {
  const startTime = Date.now();
  
  // Log security-relevant information
  const logData = {
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    method: req.method,
    url: req.url,
    timestamp: new Date().toISOString(),
    userId: req.user?.userId || null
  };

  // Log suspicious patterns
  const suspiciousPatterns = [
    /\.\./,  // Path traversal
    /<script/i,  // XSS attempts
    /union.*select/i,  // SQL injection
    /javascript:/i,  // JavaScript injection
    /vbscript:/i,  // VBScript injection
    /onload=/i,  // Event handler injection
    /onerror=/i  // Error handler injection
  ];

  const isSuspicious = suspiciousPatterns.some(pattern => 
    pattern.test(req.url) || 
    pattern.test(JSON.stringify(req.body)) ||
    pattern.test(JSON.stringify(req.query))
  );

  if (isSuspicious) {
    logger.warn('Suspicious request detected:', logData);
  }

  res.on('finish', () => {
    const duration = Date.now() - startTime;
    logger.info('Request completed:', {
      ...logData,
      statusCode: res.statusCode,
      duration: `${duration}ms`
    });
  });

  next();
};

// Password utilities
class PasswordUtils {
  static async hashPassword(password) {
    return bcrypt.hash(password, SECURITY_CONFIG.BCRYPT_ROUNDS);
  }

  static async verifyPassword(password, hash) {
    return bcrypt.compare(password, hash);
  }

  static generateSecurePassword(length = 16) {
    const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
    let password = '';
    
    for (let i = 0; i < length; i++) {
      password += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    
    return password;
  }

  static checkPasswordStrength(password) {
    const checks = {
      length: password.length >= 8,
      uppercase: /[A-Z]/.test(password),
      lowercase: /[a-z]/.test(password),
      numbers: /\d/.test(password),
      special: /[!@#$%^&*(),.?":{}|<>]/.test(password),
      noCommon: !this.isCommonPassword(password)
    };

    const score = Object.values(checks).filter(Boolean).length;
    const strength = score < 3 ? 'weak' : score < 5 ? 'medium' : 'strong';

    return { checks, score, strength };
  }

  static isCommonPassword(password) {
    const commonPasswords = [
      'password', '123456', '123456789', 'qwerty', 'abc123',
      'password123', 'admin', 'letmein', 'welcome', 'monkey'
    ];
    return commonPasswords.includes(password.toLowerCase());
  }
}

// Two-factor authentication
class TwoFactorAuth {
  static generateSecret(userEmail) {
    return speakeasy.generateSecret({
      name: `FixiDesk (${userEmail})`,
      issuer: 'FixiDesk',
      length: 32
    });
  }

  static async generateQRCode(secret) {
    return QRCode.toDataURL(secret.otpauth_url);
  }

  static verifyToken(secret, token) {
    return speakeasy.totp.verify({
      secret: secret,
      encoding: 'base32',
      token: token,
      window: 2
    });
  }

  static generateBackupCodes() {
    const codes = [];
    for (let i = 0; i < 10; i++) {
      codes.push(crypto.randomBytes(4).toString('hex').toUpperCase());
    }
    return codes;
  }
}

// API key management
class APIKeyManager {
  static generateAPIKey() {
    return 'fxd_' + crypto.randomBytes(32).toString('hex');
  }

  static async validateAPIKey(apiKey) {
    try {
      const query = 'SELECT * FROM api_keys WHERE key_hash = $1 AND active = true AND (expires_at IS NULL OR expires_at > NOW())';
      const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex');
      const result = await pool.query(query, [keyHash]);
      
      if (result.rows.length === 0) {
        return null;
      }

      // Update last used timestamp
      await pool.query('UPDATE api_keys SET last_used = NOW() WHERE id = $1', [result.rows[0].id]);
      
      return result.rows[0];
    } catch (error) {
      logger.error('API key validation error:', error);
      return null;
    }
  }

  static async revokeAPIKey(keyId) {
    await pool.query('UPDATE api_keys SET active = false WHERE id = $1', [keyId]);
  }
}

// Export all security utilities
module.exports = {
  helmetConfig,
  rateLimiters,
  speedLimiter,
  securityHeaders,
  securityLogger,
  InputValidator,
  AuthMiddleware,
  SessionManager,
  BruteForceProtection,
  CSRFProtection,
  PasswordUtils,
  TwoFactorAuth,
  APIKeyManager,
  SECURITY_CONFIG
};
