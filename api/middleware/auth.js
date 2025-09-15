const jwt = require('jsonwebtoken');
const axios = require('axios');
const rateLimit = require('express-rate-limit');

// Supabase Admin client using direct API calls
class SupabaseAdmin {
  constructor() {
    this.baseUrl = process.env.SUPABASE_URL;
    this.serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    this.headers = {
      'Authorization': `Bearer ${this.serviceKey}`,
      'apikey': this.serviceKey,
      'Content-Type': 'application/json'
    };
  }

  async getUser(token) {
    try {
      const response = await axios.get(`${this.baseUrl}/auth/v1/user`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'apikey': this.serviceKey
        }
      });
      return { data: { user: response.data }, error: null };
    } catch (error) {
      return { data: { user: null }, error: error.response?.data || error.message };
    }
  }

  async updateUser(userId, updates) {
    try {
      const response = await axios.put(`${this.baseUrl}/auth/v1/admin/users/${userId}`, updates, {
        headers: this.headers
      });
      return { data: { user: response.data }, error: null };
    } catch (error) {
      return { data: { user: null }, error: error.response?.data || error.message };
    }
  }

  async listUsers(options = {}) {
    try {
      const params = new URLSearchParams();
      if (options.page) params.append('page', options.page);
      if (options.perPage) params.append('per_page', options.perPage);
      
      const response = await axios.get(`${this.baseUrl}/auth/v1/admin/users?${params}`, {
        headers: this.headers
      });
      return { data: { users: response.data.users || [] }, error: null };
    } catch (error) {
      return { data: { users: [] }, error: error.response?.data || error.message };
    }
  }
}

const supabaseAdmin = new SupabaseAdmin();

// Rate limiting for authentication endpoints
const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit each IP to 5 requests per windowMs
  message: {
    error: 'Too many authentication attempts, please try again later.',
    code: 'RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 3, // Limit each IP to 3 login attempts per windowMs
  message: {
    error: 'Too many login attempts, please try again later.',
    code: 'LOGIN_RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// JWT token validation middleware
const validateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Access token required',
        code: 'MISSING_TOKEN'
      });
    }

    const token = authHeader.substring(7);

    // Verify JWT token with Supabase
    const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
    
    if (error || !user) {
      return res.status(401).json({
        error: 'Invalid or expired token',
        code: 'INVALID_TOKEN'
      });
    }

    // Add user information to request object
    req.user = user;
    req.token = token;
    
    // Log authentication event
    console.log(`Authentication successful for user: ${user.email} at ${new Date().toISOString()}`);
    
    next();
  } catch (error) {
    console.error('Token validation error:', error);
    return res.status(401).json({
      error: 'Token validation failed',
      code: 'TOKEN_VALIDATION_ERROR'
    });
  }
};

// Role-based access control middleware
const requireRole = (allowedRoles) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          error: 'Authentication required',
          code: 'AUTHENTICATION_REQUIRED'
        });
      }

      // Get user role from user metadata or database
      const userRole = req.user.user_metadata?.role || req.user.app_metadata?.role || 'user';
      
      if (!allowedRoles.includes(userRole)) {
        console.log(`Access denied for user ${req.user.email} with role ${userRole}. Required roles: ${allowedRoles.join(', ')}`);
        return res.status(403).json({
          error: 'Insufficient permissions',
          code: 'INSUFFICIENT_PERMISSIONS',
          required_roles: allowedRoles,
          user_role: userRole
        });
      }

      req.userRole = userRole;
      next();
    } catch (error) {
      console.error('Role validation error:', error);
      return res.status(500).json({
        error: 'Role validation failed',
        code: 'ROLE_VALIDATION_ERROR'
      });
    }
  };
};

// Session validation middleware
const validateSession = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Authentication required',
        code: 'AUTHENTICATION_REQUIRED'
      });
    }

    // Check if session is still valid
    const { data: session, error } = await supabaseAdmin.auth.getSession();
    
    if (error || !session) {
      return res.status(401).json({
        error: 'Session expired',
        code: 'SESSION_EXPIRED'
      });
    }

    // Check session timeout
    const sessionTimeout = process.env.SESSION_TIMEOUT || 86400; // 24 hours default
    const sessionAge = Date.now() - new Date(req.user.last_sign_in_at).getTime();
    
    if (sessionAge > sessionTimeout * 1000) {
      return res.status(401).json({
        error: 'Session timeout',
        code: 'SESSION_TIMEOUT'
      });
    }

    next();
  } catch (error) {
    console.error('Session validation error:', error);
    return res.status(500).json({
      error: 'Session validation failed',
      code: 'SESSION_VALIDATION_ERROR'
    });
  }
};

// Audit logging middleware
const auditLog = (action) => {
  return (req, res, next) => {
    const originalSend = res.send;
    
    res.send = function(data) {
      // Log the authentication event
      const logEntry = {
        timestamp: new Date().toISOString(),
        action: action,
        user_id: req.user?.id || 'anonymous',
        user_email: req.user?.email || 'unknown',
        ip_address: req.ip || req.connection.remoteAddress,
        user_agent: req.get('User-Agent'),
        success: res.statusCode < 400,
        status_code: res.statusCode,
        request_id: req.headers['x-request-id'] || 'unknown'
      };
      
      console.log('AUTH_AUDIT:', JSON.stringify(logEntry));
      
      // In production, you might want to store this in a database or send to a logging service
      
      originalSend.call(this, data);
    };
    
    next();
  };
};

// Password policy validation
const validatePasswordPolicy = (password) => {
  const minLength = 12;
  const hasUpperCase = /[A-Z]/.test(password);
  const hasLowerCase = /[a-z]/.test(password);
  const hasNumbers = /\d/.test(password);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);
  
  const errors = [];
  
  if (password.length < minLength) {
    errors.push(`Password must be at least ${minLength} characters long`);
  }
  
  if (!hasUpperCase) {
    errors.push('Password must contain at least one uppercase letter');
  }
  
  if (!hasLowerCase) {
    errors.push('Password must contain at least one lowercase letter');
  }
  
  if (!hasNumbers) {
    errors.push('Password must contain at least one number');
  }
  
  if (!hasSpecialChar) {
    errors.push('Password must contain at least one special character');
  }
  
  return {
    isValid: errors.length === 0,
    errors: errors
  };
};

// Export validateToken as default for backward compatibility
module.exports = validateToken;

// Export all functions as named exports
module.exports.validateToken = validateToken;
module.exports.requireRole = requireRole;
module.exports.validateSession = validateSession;
module.exports.auditLog = auditLog;
module.exports.authRateLimit = authRateLimit;
module.exports.loginRateLimit = loginRateLimit;
module.exports.validatePasswordPolicy = validatePasswordPolicy;
module.exports.supabaseAdmin = supabaseAdmin;
