const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const { createProxyMiddleware } = require('http-proxy-middleware');
const Redis = require('redis');
const WebSocket = require('ws');
const http = require('http');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');
const winston = require('winston');

// Import our custom middleware
const { RateLimitMiddleware, UsageTrackingMiddleware, SubscriptionMiddleware } = require('./rate-limit-middleware');
const billingRouter = require('./billing-service');

// Initialize Express app
const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Environment configuration
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://localhost:5432/fixidesk';

// Initialize Redis client
const redis = Redis.createClient({ url: REDIS_URL });
redis.connect().catch(console.error);

// Initialize PostgreSQL connection
const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Configure Winston logger
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'fixidesk-api' },
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ]
});

// Middleware setup
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));

app.use(compression());
app.use(morgan('combined', { stream: { write: message => logger.info(message.trim()) } }));

// Raw body parser for webhooks
app.use('/api/billing/webhook', express.raw({ type: 'application/json' }));

// JSON parser for other routes
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Authentication middleware
const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    
    // Check if token is blacklisted
    const isBlacklisted = await redis.get(`blacklist:${token}`);
    if (isBlacklisted) {
      return res.status(401).json({ error: 'Token has been revoked' });
    }

    // Get user details including customer_id
    const userResult = await pool.query(
      'SELECT id, email, role, customer_id FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({ error: 'User not found' });
    }

    req.user = { ...decoded, ...userResult.rows[0] };
    next();
  } catch (error) {
    logger.error('Token verification failed:', error);
    return res.status(403).json({ error: 'Invalid token' });
  }
};

// Initialize rate limiting middleware
const rateLimiter = new RateLimitMiddleware({
  requests_per_minute: 100,
  requests_per_hour: 2000,
  requests_per_day: 20000
});

// Apply rate limiting to all API routes
app.use('/api/', rateLimiter.middleware());

// WebSocket connection handling with rate limiting
const connectedClients = new Map();

wss.on('connection', (ws, req) => {
  const clientId = req.headers['x-client-id'] || Math.random().toString(36).substring(7);
  connectedClients.set(clientId, ws);

  logger.info(`WebSocket client connected: ${clientId}`);

  ws.on('message', async (message) => {
    try {
      const data = JSON.parse(message);
      await handleWebSocketMessage(clientId, data);
    } catch (error) {
      logger.error('WebSocket message error:', error);
      ws.send(JSON.stringify({ error: 'Invalid message format' }));
    }
  });

  ws.on('close', () => {
    connectedClients.delete(clientId);
    logger.info(`WebSocket client disconnected: ${clientId}`);
  });

  ws.send(JSON.stringify({
    type: 'connection',
    status: 'connected',
    clientId: clientId
  }));
});

async function handleWebSocketMessage(clientId, data) {
  const ws = connectedClients.get(clientId);
  if (!ws) return;

  switch (data.type) {
    case 'subscribe':
      await handleSubscription(clientId, data.channels);
      break;
    case 'unsubscribe':
      await handleUnsubscription(clientId, data.channels);
      break;
    case 'ping':
      ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
      break;
    default:
      ws.send(JSON.stringify({ error: 'Unknown message type' }));
  }
}

async function handleSubscription(clientId, channels) {
  for (const channel of channels) {
    await redis.sAdd(`subscribers:${channel}`, clientId);
  }
  
  const ws = connectedClients.get(clientId);
  if (ws) {
    ws.send(JSON.stringify({
      type: 'subscription',
      status: 'subscribed',
      channels: channels
    }));
  }
}

async function handleUnsubscription(clientId, channels) {
  for (const channel of channels) {
    await redis.sRem(`subscribers:${channel}`, clientId);
  }
  
  const ws = connectedClients.get(clientId);
  if (ws) {
    ws.send(JSON.stringify({
      type: 'subscription',
      status: 'unsubscribed',
      channels: channels
    }));
  }
}

async function broadcastToChannel(channel, data) {
  const subscribers = await redis.sMembers(`subscribers:${channel}`);
  
  subscribers.forEach(clientId => {
    const ws = connectedClients.get(clientId);
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'broadcast',
        channel: channel,
        data: data
      }));
    }
  });
}

// Health check endpoint (no rate limiting)
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    await redis.ping();

    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      services: {
        database: 'connected',
        redis: 'connected',
        websocket: `${connectedClients.size} clients`
      }
    });
  } catch (error) {
    logger.error('Health check failed:', error);
    res.status(503).json({
      status: 'unhealthy',
      error: error.message
    });
  }
});

// Authentication endpoints with usage tracking
app.post('/api/auth/login', 
  UsageTrackingMiddleware.track('login_attempts'),
  async (req, res) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password required' });
      }

      // Check rate limiting for login attempts
      const loginAttempts = await redis.get(`login_attempts:${email}`);
      if (loginAttempts && parseInt(loginAttempts) > 5) {
        return res.status(429).json({ error: 'Too many login attempts. Try again later.' });
      }

      // Query user from database
      const userQuery = 'SELECT id, email, password_hash, role, active, customer_id FROM users WHERE email = $1';
      const userResult = await pool.query(userQuery, [email]);

      if (userResult.rows.length === 0) {
        await redis.incr(`login_attempts:${email}`);
        await redis.expire(`login_attempts:${email}`, 900);
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const user = userResult.rows[0];

      if (!user.active) {
        return res.status(401).json({ error: 'Account is disabled' });
      }

      const isValidPassword = await bcrypt.compare(password, user.password_hash);
      if (!isValidPassword) {
        await redis.incr(`login_attempts:${email}`);
        await redis.expire(`login_attempts:${email}`, 900);
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      await redis.del(`login_attempts:${email}`);

      const token = jwt.sign(
        { 
          userId: user.id, 
          email: user.email, 
          role: user.role,
          customerId: user.customer_id
        },
        JWT_SECRET,
        { expiresIn: '24h' }
      );

      await redis.setEx(`session:${user.id}`, 86400, JSON.stringify({
        userId: user.id,
        email: user.email,
        role: user.role,
        customerId: user.customer_id,
        loginTime: new Date().toISOString()
      }));

      logger.info(`User logged in: ${user.email}`);

      res.json({
        token,
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          customerId: user.customer_id
        }
      });
    } catch (error) {
      logger.error('Login error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

app.post('/api/auth/logout', 
  authenticateToken,
  UsageTrackingMiddleware.track('logout_events'),
  async (req, res) => {
    try {
      const token = req.headers['authorization'].split(' ')[1];
      
      await redis.setEx(`blacklist:${token}`, 86400, 'true');
      await redis.del(`session:${req.user.userId}`);

      logger.info(`User logged out: ${req.user.email}`);
      
      res.json({ message: 'Logged out successfully' });
    } catch (error) {
      logger.error('Logout error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// Enhanced Tickets API with subscription validation and usage tracking
app.get('/api/tickets', 
  authenticateToken,
  SubscriptionMiddleware.requireActiveSubscription(),
  SubscriptionMiddleware.checkUsageLimit('tickets_per_month'),
  UsageTrackingMiddleware.trackAPICall(),
  async (req, res) => {
    try {
      const { 
        page = 1, 
        limit = 20, 
        status, 
        priority, 
        assigned_to, 
        search,
        sort_by = 'created_at',
        sort_order = 'DESC'
      } = req.query;

      const offset = (page - 1) * limit;
      let whereClause = 'WHERE 1=1';
      const queryParams = [];
      let paramIndex = 1;

      // Add tenant isolation
      whereClause += ` AND customer_id = $${paramIndex}`;
      queryParams.push(req.user.customerId);
      paramIndex++;

      if (status) {
        whereClause += ` AND status = $${paramIndex}`;
        queryParams.push(status);
        paramIndex++;
      }

      if (priority) {
        whereClause += ` AND priority = $${paramIndex}`;
        queryParams.push(priority);
        paramIndex++;
      }

      if (assigned_to) {
        whereClause += ` AND assigned_to = $${paramIndex}`;
        queryParams.push(assigned_to);
        paramIndex++;
      }

      if (search) {
        whereClause += ` AND (title ILIKE $${paramIndex} OR description ILIKE $${paramIndex})`;
        queryParams.push(`%${search}%`);
        paramIndex++;
      }

      const query = `
        SELECT 
          t.*,
          u.name as assigned_to_name,
          c.name as customer_name,
          c.email as customer_email,
          COUNT(*) OVER() as total_count
        FROM tickets t
        LEFT JOIN users u ON t.assigned_to = u.id
        LEFT JOIN customers c ON t.customer_id = c.id
        ${whereClause}
        ORDER BY ${sort_by} ${sort_order}
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;

      queryParams.push(limit, offset);

      const result = await pool.query(query, queryParams);
      const totalCount = result.rows.length > 0 ? result.rows[0].total_count : 0;

      const cacheKey = `tickets:${req.user.customerId}:${JSON.stringify(req.query)}`;
      await redis.setEx(cacheKey, 300, JSON.stringify(result.rows));

      res.json({
        tickets: result.rows,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(totalCount),
          pages: Math.ceil(totalCount / limit)
        }
      });
    } catch (error) {
      logger.error('Get tickets error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

app.post('/api/tickets', 
  authenticateToken,
  SubscriptionMiddleware.requireActiveSubscription(),
  SubscriptionMiddleware.checkUsageLimit('tickets_per_month'),
  UsageTrackingMiddleware.trackAPICall(),
  UsageTrackingMiddleware.track('tickets_created'),
  async (req, res) => {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      const {
        title,
        description,
        priority = 'medium',
        category,
        tags = []
      } = req.body;

      if (!title || !description) {
        return res.status(400).json({ error: 'Title and description are required' });
      }

      const ticketQuery = `
        INSERT INTO tickets (title, description, priority, customer_id, category, status, created_by, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, 'open', $6, NOW(), NOW())
        RETURNING *
      `;

      const ticketResult = await client.query(ticketQuery, [
        title, description, priority, req.user.customerId, category, req.user.userId
      ]);

      const ticket = ticketResult.rows[0];

      if (tags.length > 0) {
        const tagQueries = tags.map(tag => 
          client.query('INSERT INTO ticket_tags (ticket_id, tag) VALUES ($1, $2)', [ticket.id, tag])
        );
        await Promise.all(tagQueries);
      }

      await client.query(
        'INSERT INTO ticket_activities (ticket_id, user_id, action, details, created_at) VALUES ($1, $2, $3, $4, NOW())',
        [ticket.id, req.user.userId, 'created', `Ticket created: ${title}`]
      );

      await client.query('COMMIT');

      await broadcastToChannel('tickets', {
        type: 'ticket_created',
        ticket: ticket
      });

      logger.info(`Ticket created: ${ticket.id} by ${req.user.email}`);

      res.status(201).json(ticket);
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Create ticket error:', error);
      res.status(500).json({ error: 'Internal server error' });
    } finally {
      client.release();
    }
  }
);

// AI endpoints with feature validation and usage tracking
app.post('/api/ai/chat',
  authenticateToken,
  SubscriptionMiddleware.requireActiveSubscription(),
  SubscriptionMiddleware.requireFeature('ai_responses'),
  SubscriptionMiddleware.checkUsageLimit('api_calls_per_month'),
  UsageTrackingMiddleware.trackAIRequest(),
  async (req, res) => {
    try {
      // AI chat logic here
      res.json({ message: 'AI response', usage_tracked: true });
    } catch (error) {
      logger.error('AI chat error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// Billing routes
app.use('/api/billing', billingRouter);

// Analytics with subscription validation
app.get('/api/analytics/overview', 
  authenticateToken,
  SubscriptionMiddleware.requireActiveSubscription(),
  SubscriptionMiddleware.requireFeature('basic_analytics'),
  UsageTrackingMiddleware.trackAPICall(),
  async (req, res) => {
    try {
      const { timeRange = '30d' } = req.query;
      
      const cacheKey = `analytics:overview:${req.user.customerId}:${timeRange}`;
      const cached = await redis.get(cacheKey);
      
      if (cached) {
        return res.json(JSON.parse(cached));
      }

      const days = parseInt(timeRange.replace('d', ''));
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      const [ticketStats, resolutionTimes] = await Promise.all([
        pool.query(`
          SELECT 
            COUNT(*) as total_tickets,
            COUNT(*) FILTER (WHERE status = 'open') as open_tickets,
            COUNT(*) FILTER (WHERE status = 'resolved') as resolved_tickets,
            COUNT(*) FILTER (WHERE status = 'closed') as closed_tickets,
            COUNT(*) FILTER (WHERE priority = 'high') as high_priority,
            COUNT(*) FILTER (WHERE created_at >= $1) as recent_tickets
          FROM tickets
          WHERE customer_id = $2
        `, [startDate, req.user.customerId]),

        pool.query(`
          SELECT 
            AVG(EXTRACT(EPOCH FROM (resolved_at - created_at))/3600) as avg_resolution_hours,
            PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (resolved_at - created_at))/3600) as median_resolution_hours
          FROM tickets 
          WHERE resolved_at IS NOT NULL 
          AND created_at >= $1 
          AND customer_id = $2
        `, [startDate, req.user.customerId])
      ]);

      const analytics = {
        tickets: ticketStats.rows[0],
        resolution_times: resolutionTimes.rows[0],
        generated_at: new Date().toISOString()
      };

      await redis.setEx(cacheKey, 600, JSON.stringify(analytics));

      res.json(analytics);
    } catch (error) {
      logger.error('Analytics overview error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// Proxy to microservices with rate limiting
app.use('/api/crm', 
  authenticateToken,
  SubscriptionMiddleware.requireActiveSubscription(),
  createProxyMiddleware({
    target: 'http://localhost:3002',
    changeOrigin: true,
    pathRewrite: { '^/api/crm': '' },
    onProxyReq: (proxyReq, req) => {
      proxyReq.setHeader('x-customer-id', req.user.customerId);
    }
  })
);

app.use('/api/marketing', 
  authenticateToken,
  SubscriptionMiddleware.requireActiveSubscription(),
  createProxyMiddleware({
    target: 'http://localhost:3003',
    changeOrigin: true,
    pathRewrite: { '^/api/marketing': '' },
    onProxyReq: (proxyReq, req) => {
      proxyReq.setHeader('x-customer-id', req.user.customerId);
    }
  })
);

app.use('/api/chat', 
  authenticateToken,
  SubscriptionMiddleware.requireActiveSubscription(),
  createProxyMiddleware({
    target: 'http://localhost:3004',
    changeOrigin: true,
    pathRewrite: { '^/api/chat': '' },
    onProxyReq: (proxyReq, req) => {
      proxyReq.setHeader('x-customer-id', req.user.customerId);
    }
  })
);

app.use('/api/ai-orchestrator', 
  authenticateToken,
  SubscriptionMiddleware.requireActiveSubscription(),
  SubscriptionMiddleware.requireFeature('ai_responses'),
  createProxyMiddleware({
    target: 'http://localhost:3005',
    changeOrigin: true,
    pathRewrite: { '^/api/ai-orchestrator': '' },
    onProxyReq: (proxyReq, req) => {
      proxyReq.setHeader('x-customer-id', req.user.customerId);
    }
  })
);

// Error handling middleware
app.use((error, req, res, next) => {
  logger.error('Unhandled error:', error);
  
  res.status(error.status || 500).json({
    error: process.env.NODE_ENV === 'production' 
      ? 'Internal server error' 
      : error.message,
    ...(process.env.NODE_ENV !== 'production' && { stack: error.stack })
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully');
  
  server.close(() => {
    logger.info('HTTP server closed');
    
    Promise.all([
      pool.end(),
      redis.quit()
    ]).then(() => {
      logger.info('Database connections closed');
      process.exit(0);
    }).catch((error) => {
      logger.error('Error during shutdown:', error);
      process.exit(1);
    });
  });
});

// Start server
server.listen(PORT, () => {
  logger.info(`FixiDesk API server with billing running on port ${PORT}`);
  logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = { app, server, wss };
