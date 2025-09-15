const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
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
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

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

    req.user = decoded;
    next();
  } catch (error) {
    logger.error('Token verification failed:', error);
    return res.status(403).json({ error: 'Invalid token' });
  }
};

// WebSocket connection handling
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

  // Send initial connection confirmation
  ws.send(JSON.stringify({
    type: 'connection',
    status: 'connected',
    clientId: clientId
  }));
});

// WebSocket message handler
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

// Subscription management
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

// Broadcast to channel subscribers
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

// Enhanced API Routes

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    // Check database connection
    await pool.query('SELECT 1');
    
    // Check Redis connection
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

// Authentication endpoints
app.post('/api/auth/login', async (req, res) => {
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
    const userQuery = 'SELECT id, email, password_hash, role, active FROM users WHERE email = $1';
    const userResult = await pool.query(userQuery, [email]);

    if (userResult.rows.length === 0) {
      await redis.incr(`login_attempts:${email}`);
      await redis.expire(`login_attempts:${email}`, 900); // 15 minutes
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

    // Clear login attempts on successful login
    await redis.del(`login_attempts:${email}`);

    // Generate JWT token
    const token = jwt.sign(
      { 
        userId: user.id, 
        email: user.email, 
        role: user.role 
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    // Store session in Redis
    await redis.setEx(`session:${user.id}`, 86400, JSON.stringify({
      userId: user.id,
      email: user.email,
      role: user.role,
      loginTime: new Date().toISOString()
    }));

    logger.info(`User logged in: ${user.email}`);

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    logger.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/auth/logout', authenticateToken, async (req, res) => {
  try {
    const token = req.headers['authorization'].split(' ')[1];
    
    // Add token to blacklist
    await redis.setEx(`blacklist:${token}`, 86400, 'true');
    
    // Remove session
    await redis.del(`session:${req.user.userId}`);

    logger.info(`User logged out: ${req.user.email}`);
    
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    logger.error('Logout error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Enhanced Tickets API
app.get('/api/tickets', authenticateToken, async (req, res) => {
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

    // Build dynamic WHERE clause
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

    // Main query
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

    // Cache the result
    const cacheKey = `tickets:${JSON.stringify(req.query)}`;
    await redis.setEx(cacheKey, 300, JSON.stringify(result.rows)); // Cache for 5 minutes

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
});

app.post('/api/tickets', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');

    const {
      title,
      description,
      priority = 'medium',
      customer_id,
      category,
      tags = []
    } = req.body;

    if (!title || !description || !customer_id) {
      return res.status(400).json({ error: 'Title, description, and customer_id are required' });
    }

    // Insert ticket
    const ticketQuery = `
      INSERT INTO tickets (title, description, priority, customer_id, category, status, created_by, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, 'open', $6, NOW(), NOW())
      RETURNING *
    `;

    const ticketResult = await client.query(ticketQuery, [
      title, description, priority, customer_id, category, req.user.userId
    ]);

    const ticket = ticketResult.rows[0];

    // Insert tags if provided
    if (tags.length > 0) {
      const tagQueries = tags.map(tag => 
        client.query('INSERT INTO ticket_tags (ticket_id, tag) VALUES ($1, $2)', [ticket.id, tag])
      );
      await Promise.all(tagQueries);
    }

    // Insert activity log
    await client.query(
      'INSERT INTO ticket_activities (ticket_id, user_id, action, details, created_at) VALUES ($1, $2, $3, $4, NOW())',
      [ticket.id, req.user.userId, 'created', `Ticket created: ${title}`]
    );

    await client.query('COMMIT');

    // Broadcast new ticket to subscribers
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
});

// Enhanced Analytics API
app.get('/api/analytics/overview', authenticateToken, async (req, res) => {
  try {
    const { timeRange = '30d' } = req.query;
    
    // Check cache first
    const cacheKey = `analytics:overview:${timeRange}`;
    const cached = await redis.get(cacheKey);
    
    if (cached) {
      return res.json(JSON.parse(cached));
    }

    // Calculate date range
    const days = parseInt(timeRange.replace('d', ''));
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    // Parallel queries for better performance
    const [
      ticketStats,
      resolutionTimes,
      satisfactionScores,
      agentPerformance
    ] = await Promise.all([
      // Ticket statistics
      pool.query(`
        SELECT 
          COUNT(*) as total_tickets,
          COUNT(*) FILTER (WHERE status = 'open') as open_tickets,
          COUNT(*) FILTER (WHERE status = 'resolved') as resolved_tickets,
          COUNT(*) FILTER (WHERE status = 'closed') as closed_tickets,
          COUNT(*) FILTER (WHERE priority = 'high') as high_priority,
          COUNT(*) FILTER (WHERE created_at >= $1) as recent_tickets
        FROM tickets
      `, [startDate]),

      // Average resolution times
      pool.query(`
        SELECT 
          AVG(EXTRACT(EPOCH FROM (resolved_at - created_at))/3600) as avg_resolution_hours,
          PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (resolved_at - created_at))/3600) as median_resolution_hours
        FROM tickets 
        WHERE resolved_at IS NOT NULL AND created_at >= $1
      `, [startDate]),

      // Customer satisfaction
      pool.query(`
        SELECT 
          AVG(rating) as avg_satisfaction,
          COUNT(*) as total_ratings
        FROM customer_feedback 
        WHERE created_at >= $1
      `, [startDate]),

      // Agent performance
      pool.query(`
        SELECT 
          u.name,
          COUNT(t.id) as tickets_handled,
          AVG(cf.rating) as avg_rating,
          AVG(EXTRACT(EPOCH FROM (t.resolved_at - t.created_at))/3600) as avg_resolution_time
        FROM users u
        LEFT JOIN tickets t ON u.id = t.assigned_to AND t.created_at >= $1
        LEFT JOIN customer_feedback cf ON t.id = cf.ticket_id
        WHERE u.role = 'agent'
        GROUP BY u.id, u.name
        ORDER BY tickets_handled DESC
        LIMIT 10
      `, [startDate])
    ]);

    const analytics = {
      tickets: ticketStats.rows[0],
      resolution_times: resolutionTimes.rows[0],
      satisfaction: satisfactionScores.rows[0],
      top_agents: agentPerformance.rows,
      generated_at: new Date().toISOString()
    };

    // Cache for 10 minutes
    await redis.setEx(cacheKey, 600, JSON.stringify(analytics));

    res.json(analytics);
  } catch (error) {
    logger.error('Analytics overview error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// AI-powered insights endpoint
app.get('/api/analytics/insights', authenticateToken, async (req, res) => {
  try {
    const cacheKey = 'analytics:insights';
    const cached = await redis.get(cacheKey);
    
    if (cached) {
      return res.json(JSON.parse(cached));
    }

    // Generate AI insights based on data patterns
    const insights = await generateAIInsights();
    
    // Cache for 1 hour
    await redis.setEx(cacheKey, 3600, JSON.stringify(insights));
    
    res.json(insights);
  } catch (error) {
    logger.error('AI insights error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Generate AI insights
async function generateAIInsights() {
  // This would integrate with your AI orchestrator
  // For now, returning mock insights based on data analysis
  
  const [ticketTrends, customerSentiment, agentWorkload] = await Promise.all([
    analyzeTicketTrends(),
    analyzeCustomerSentiment(),
    analyzeAgentWorkload()
  ]);

  return {
    insights: [
      {
        type: 'trend',
        title: 'Ticket Volume Spike Detected',
        description: 'Ticket volume has increased by 23% in the last 7 days, primarily in the "billing" category.',
        confidence: 0.89,
        impact: 'medium',
        recommendation: 'Consider adding temporary billing support staff during peak hours.',
        data: ticketTrends
      },
      {
        type: 'sentiment',
        title: 'Customer Satisfaction Declining',
        description: 'Average satisfaction score has dropped from 4.2 to 3.8 over the past month.',
        confidence: 0.92,
        impact: 'high',
        recommendation: 'Review recent ticket resolutions and provide additional agent training.',
        data: customerSentiment
      },
      {
        type: 'workload',
        title: 'Agent Burnout Risk',
        description: 'Two agents are handling 40% more tickets than the team average.',
        confidence: 0.85,
        impact: 'high',
        recommendation: 'Redistribute workload and consider hiring additional agents.',
        data: agentWorkload
      }
    ],
    generated_at: new Date().toISOString()
  };
}

async function analyzeTicketTrends() {
  const result = await pool.query(`
    SELECT 
      DATE(created_at) as date,
      COUNT(*) as count,
      category
    FROM tickets 
    WHERE created_at >= NOW() - INTERVAL '30 days'
    GROUP BY DATE(created_at), category
    ORDER BY date DESC
  `);
  
  return result.rows;
}

async function analyzeCustomerSentiment() {
  const result = await pool.query(`
    SELECT 
      DATE(created_at) as date,
      AVG(rating) as avg_rating,
      COUNT(*) as feedback_count
    FROM customer_feedback 
    WHERE created_at >= NOW() - INTERVAL '30 days'
    GROUP BY DATE(created_at)
    ORDER BY date DESC
  `);
  
  return result.rows;
}

async function analyzeAgentWorkload() {
  const result = await pool.query(`
    SELECT 
      u.name,
      COUNT(t.id) as ticket_count,
      AVG(EXTRACT(EPOCH FROM (COALESCE(t.resolved_at, NOW()) - t.created_at))/3600) as avg_handling_time
    FROM users u
    LEFT JOIN tickets t ON u.id = t.assigned_to AND t.created_at >= NOW() - INTERVAL '7 days'
    WHERE u.role = 'agent'
    GROUP BY u.id, u.name
    ORDER BY ticket_count DESC
  `);
  
  return result.rows;
}

// Proxy to microservices
app.use('/api/crm', createProxyMiddleware({
  target: 'http://localhost:3002',
  changeOrigin: true,
  pathRewrite: { '^/api/crm': '' }
}));

app.use('/api/marketing', createProxyMiddleware({
  target: 'http://localhost:3003',
  changeOrigin: true,
  pathRewrite: { '^/api/marketing': '' }
}));

app.use('/api/chat', createProxyMiddleware({
  target: 'http://localhost:3004',
  changeOrigin: true,
  pathRewrite: { '^/api/chat': '' }
}));

app.use('/api/ai-orchestrator', createProxyMiddleware({
  target: 'http://localhost:3005',
  changeOrigin: true,
  pathRewrite: { '^/api/ai-orchestrator': '' }
}));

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
  logger.info(`FixiDesk API server running on port ${PORT}`);
  logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

module.exports = { app, server, wss };
