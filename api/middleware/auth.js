const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'default-secret';

const validateToken = (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      // For development, create a default user
      req.user = {
        id: 'demo-user-id',
        email: 'demo@fixidesk.com',
        org_id: 'demo-org-id'
      };
      return next();
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    // For development, allow without token
    req.user = {
      id: 'demo-user-id',
      email: 'demo@fixidesk.com',
      org_id: 'demo-org-id'
    };
    next();
  }
};

const auditLog = (action) => {
  return (req, res, next) => {
    console.log(`Audit Log: ${action} - User: ${req.user?.id || 'anonymous'}`);
    next();
  };
};

const authRateLimit = (req, res, next) => {
  next(); // Skip rate limiting for development
};

module.exports = {
  validateToken,
  auditLog,
  authRateLimit
};