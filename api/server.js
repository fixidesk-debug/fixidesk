// Load environment variables first
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const fs = require('fs');
const axios = require('axios');
const Redis = require('ioredis');
const client = require('prom-client');
const { createClient } = require('@supabase/supabase-js');
const rateLimit = require('express-rate-limit');
const { logger, requestLogger, errorLogger } = require('./middleware/logger');
const { compressionMiddleware, performanceMiddleware, timeoutMiddleware, memoryMonitor } = require('./middleware/performance');
const { metricsMiddleware, metricsHandler, startMetricsCollection, recordBusinessEvent } = require('./middleware/metrics');

// Import route handlers
const authRoutes = require('./routes/auth');
const ticketRoutes = require('./routes/tickets');
const chatwootRoutes = require('./routes/chatwoot');
const espocrmRoutes = require('./routes/espocrm');
const mauticRoutes = require('./routes/mautic');
const knowledgeBaseRoutes = require('./routes/knowledge-base');
const analyticsRoutes = require('./routes/analytics');
const automationRoutes = require('./routes/automation');
const aiAutomationRoutes = require('./routes/ai-automation');
const aiControlRoutes = require('./routes/ai-control');
const { mailcowSMTP } = require('../smtp-server/mailcow-integration');
const { validateToken } = require('./middleware/auth');

const PORT = process.env.API_PORT || 3217;
const REDIS_URL = process.env.REDIS_URL || 'redis://redis:6379';
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const AI_ORCHESTRATOR_URL = process.env.AI_ORCHESTRATOR_URL || 'http://ai-orchestrator:8888';
const AUTOMATION_SERVICE_URL = process.env.AUTOMATION_SERVICE_URL || 'http://automation-service:3001';
const INTERNAL_TOKEN = process.env.INTERNAL_TOKEN || '';
const STREAM_URL = process.env.STREAM_URL || 'ws://ai-orchestrator:8888/voice';
const { v4: uuidv4 } = require('uuid');

// Initialize Supabase client
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Redis client with error handling
const redis = new Redis(REDIS_URL, {
  retryDelayOnFailover: 100,
  enableReadyCheck: false,
  maxRetriesPerRequest: 3,
  lazyConnect: true
});

const redisSub = new Redis(REDIS_URL, {
  retryDelayOnFailover: 100,
  enableReadyCheck: false,
  maxRetriesPerRequest: 3,
  lazyConnect: true
});

// Handle Redis connection errors
redis.on('error', (err) => {
  console.warn('Redis connection error:', err.message);
});

redis.on('connect', () => {
  console.log('✅ Redis connected');
});

redisSub.on('error', (err) => {
  console.warn('Redis subscriber connection error:', err.message);
});

console.log('✅ Custom database client initialized');

const app = express();
app.set('trust proxy', 1); // Trust first proxy (Cloudflare)

// Start memory monitoring
memoryMonitor();

// Apply performance middleware
app.use(compressionMiddleware);
app.use(performanceMiddleware);
app.use(timeoutMiddleware(30000));
app.use(requestLogger);
app.use(metricsMiddleware);

// Optimized rate limiting with Redis store
const globalRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'production' ? 500 : 1000,
  message: {
    error: 'Too many requests from this IP, please try again later.',
    code: 'GLOBAL_RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
  trustProxy: true,
  skip: (req) => {
    // Skip rate limiting for health checks
    return req.path === '/health' || req.path === '/metrics';
  }
});

// API-specific rate limiting
const apiRateLimit = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 100, // More restrictive for API endpoints
  message: {
    error: 'API rate limit exceeded',
    code: 'API_RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false
});

app.use(globalRateLimit);
app.use('/api', apiRateLimit);

// Production-grade helmet configuration with enhanced CSP
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      connectSrc: [
        "'self'", 
        "https://*.supabase.co",
        "wss://*.supabase.co",
        "https://api.fixidesk.help",
        process.env.NODE_ENV === 'development' ? "http://localhost:8080" : null
      ].filter(Boolean),
      scriptSrc: [
        "'self'", 
        "'unsafe-inline'", // Only for development
        process.env.NODE_ENV === 'development' ? "'unsafe-eval'" : null,
        "data:"
      ].filter(Boolean),
      scriptSrcElem: ["'self'", "'unsafe-inline'", "data:"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      imgSrc: ["'self'", "data:", "https:", "blob:"],
      fontSrc: ["'self'", "https:", "data:", "https://fonts.gstatic.com"],
      frameSrc: ["'none'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null
    },
  },
  crossOriginEmbedderPolicy: false, // Disable for compatibility
  hsts: {
    maxAge: 31536000, // 1 year
    includeSubDomains: true,
    preload: true
  },
  noSniff: true,
  xssFilter: true,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
}));

// Optimized CORS configuration
const allowedOrigins = process.env.NODE_ENV === 'production' 
  ? ['https://www.fixidesk.help', 'https://fixidesk.help', 'https://api.fixidesk.help']
  : ['http://localhost:3000', 'http://localhost:5173', 'http://localhost:8080', 'http://localhost:3217'];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: [
    'Content-Type', 
    'Authorization', 
    'X-Requested-With',
    'X-Request-ID',
    'X-API-Key'
  ],
  exposedHeaders: ['X-Request-ID'],
  maxAge: 86400 // 24 hours
}));

app.use(express.json({ limit: '5mb' }));

// Correlation ID and audit middleware
app.use((req, _res, next) => {
  req.correlationId = req.headers['x-correlation-id'] || uuidv4();
  next();
});

function auditLog(event, meta = {}) {
  try {
    const line = JSON.stringify({
      ts: new Date().toISOString(),
      event,
      correlationId: meta.correlationId,
      userId: meta.userId,
      orgId: meta.orgId,
      route: meta.route,
      extra: meta.extra || {}
    });
    console.log(line);
  } catch {}
}

function generateTraceHeaders(existing = {}) {
  // Minimal W3C traceparent generator
  const randHex = (len) => [...crypto.getRandomValues(new Uint8Array(len/2))].map(b => b.toString(16).padStart(2,'0')).join('');
  const traceId = (existing['traceparent']?.split('-')[1]) || randHex(32);
  const spanId = randHex(16);
  const traceparent = `00-${traceId}-${spanId}-01`;
  return { traceparent };
}

// Metrics
const collectDefaultMetrics = client.collectDefaultMetrics;
collectDefaultMetrics();
const httpReqs = new client.Counter({ name: 'api_http_requests_total', help: 'HTTP requests total', labelNames: ['route', 'method', 'status'] });

// Serve static files from dist directory with proper MIME types
app.use(express.static('dist', {
  setHeaders: (res, path) => {
    if (path.endsWith('.js')) {
      res.setHeader('Content-Type', 'text/javascript');
    } else if (path.endsWith('.mjs')) {
      res.setHeader('Content-Type', 'text/javascript');
    } else if (path.endsWith('.tsx')) {
      res.setHeader('Content-Type', 'text/javascript');
    } else if (path.endsWith('.ts')) {
      res.setHeader('Content-Type', 'text/javascript');
    }
  }
}));

// Catch-all handler for SPA routing
app.get('/', (req, res) => {
  res.sendFile(path.join(process.cwd(), 'dist', 'index.html'));
});

// SPA routes - serve index.html for frontend routing
const serveSPA = (req, res) => {
  res.sendFile(path.join(process.cwd(), 'dist', 'index.html'));
};

app.get('/login', serveSPA);
app.get('/signup', serveSPA);
app.get('/dashboard', serveSPA);
app.get('/reset-password', serveSPA);
app.get('/invite', serveSPA);
app.get('/settings', serveSPA);
// Remove problematic wildcard route

app.get('/health', (_req, res) => res.json({ ok: true }));
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

// Health endpoint
app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'fixidesk-api', time: new Date().toISOString() });
});

// Register API routes
app.use('/api/auth', authRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/chatwoot', chatwootRoutes);
app.use('/api/espocrm', espocrmRoutes);
app.use('/api/mautic', mauticRoutes);
app.use('/api/knowledge-base', knowledgeBaseRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/automation', automationRoutes);
app.use('/api/ai-automation', aiAutomationRoutes);
app.use('/api/ai-control', aiControlRoutes);

// SMTP/Email routes
app.post('/api/email/send', validateToken, async (req, res) => {
  try {
    const { to, templateKey, data, priority = 'normal' } = req.body;
    
    if (!to || !templateKey) {
      return res.status(400).json({ error: 'Missing required fields: to, templateKey' });
    }

    const result = await mailcowSMTP.sendEmail({
      to,
      templateKey,
      data,
      priority
    });

    res.json({ 
      success: true, 
      messageId: result.messageId,
      message: 'Email sent successfully'
    });
  } catch (error) {
    logger.error('Email send error:', error);
    res.status(500).json({ error: 'Failed to send email', details: error.message });
  }
});

// Email health check
app.get('/api/email/health', async (req, res) => {
  try {
    const health = await mailcowSMTP.healthCheck();
    res.json(health);
  } catch (error) {
    res.status(500).json({ 
      status: 'unhealthy', 
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Twilio Integration Routes
const twilioRoutes = require('./routes/twilio');
app.use('/api/twilio', twilioRoutes);

// Social Media Integration Routes
const socialRoutes = require('./routes/social');
app.use('/api/social', socialRoutes);

// Upstream connectivity checks (orchestrator, activepieces)
app.get('/api/upstreams', wrapRoute('/api/upstreams', 'GET', async (req, res) => {
  const report = {
    orchestrator: { url: ORCHESTRATOR_URL, ok: false },
    activepieces: { url: process.env.AP_BACKEND_URL || 'http://activepieces:80', ok: false },
    redis: { url: REDIS_URL, ok: false }
  };
  try {
    await axios.get(ORCHESTRATOR_URL, { timeout: 2500 });
    report.orchestrator.ok = true;
  } catch {}
  try {
    await axios.get((process.env.AP_BACKEND_URL || 'http://activepieces:80') + '/v1/flows', { timeout: 2500 });
    report.activepieces.ok = true;
  } catch {}
  try {
    await redis.ping();
    report.redis.ok = true;
  } catch {}
  res.json(report);
}));

// Use the production-grade authentication middleware
const authenticate = validateToken;

function wrapRoute(route, method, handler) {
  return async function(req, res) {
    try {
      await handler(req, res);
    } finally {
      httpReqs.inc({ route, method, status: res.statusCode });
    }
  }
}

// GET /api/tickets - list tickets for org
app.get('/api/tickets', authenticate, wrapRoute('/api/tickets', 'GET', async (req, res) => {
  const orgId = req.user.org_id;
  if (!orgId) return res.json({ tickets: [] });
  const { data, error } = await supabase.from('tickets').select('*').eq('org_id', orgId).order('created_at', { ascending: false });
  if (error) return res.status(500).json({ error: error.message });
  res.json({ tickets: data || [] });
}));

// POST /api/tickets - create ticket
app.post('/api/tickets', authenticate, wrapRoute('/api/tickets', 'POST', async (req, res) => {
  const orgId = req.user.org_id;
  if (!orgId) return res.status(400).json({ error: 'no_org' });
  const { subject, description, priority } = req.body || {};
  if (!subject) return res.status(400).json({ error: 'subject required' });
  const payload = {
    org_id: orgId,
    title: subject,
    description: description || '',
    priority: priority || 'medium',
    status: 'open',
    customer_id: req.user.id,
    customer_email: req.user.email,
  };
  const { data, error } = await supabase.from('tickets').insert(payload).select('*').single();
  if (error) return res.status(500).json({ error: error.message });
  await redis.publish(`tickets:org:${orgId}`, JSON.stringify({ type: 'created', ticket: data }));
  auditLog('ticket_created', { correlationId: req.correlationId, userId: req.user.id, orgId, route: '/api/tickets', extra: { ticketId: data.id } });
  res.status(201).json(data);
}));

// GET /api/tickets/:id - ticket and messages
app.get('/api/tickets/:id', authenticate, wrapRoute('/api/tickets/:id', 'GET', async (req, res) => {
  const id = req.params.id;
  const { data: ticket, error: tErr } = await supabase.from('tickets').select('*').eq('id', id).single();
  if (tErr) return res.status(404).json({ error: 'not found' });
  if (ticket.org_id !== req.user.org_id) return res.status(403).json({ error: 'forbidden' });
  const { data: messages, error: mErr } = await supabase.from('ticket_messages').select('*').eq('ticket_id', id).order('created_at');
  if (mErr) return res.status(500).json({ error: mErr.message });
  res.json({ ticket, messages });
}));

// GET /api/ticket-categories - list categories (org-scoped if table contains org_id)
app.get('/api/ticket-categories', authenticate, wrapRoute('/api/ticket-categories', 'GET', async (req, res) => {
  try {
    let query = supabase.from('ticket_categories').select('*').order('name');
    // Attempt org scoping if column exists
    if (req.user?.org_id) {
      try {
        query = query.eq('org_id', req.user.org_id);
      } catch {
        // if org_id column doesn't exist, ignore
      }
    }
    const { data, error } = await query;
    if (error) return res.status(500).json({ error: error.message });
    res.json({ categories: data || [] });
  } catch (_e) {
    res.json({ categories: [] });
  }
}));

// POST /api/ticket-categories/seed - seed default categories for current org
app.post('/api/ticket-categories/seed', authenticate, wrapRoute('/api/ticket-categories/seed', 'POST', async (req, res) => {
  const orgId = req.user.org_id;
  if (!orgId) return res.status(400).json({ error: 'no_org' });
  const defaults = [
    { name: 'General', color: '#6b7280' },
    { name: 'Billing', color: '#f59e0b' },
    { name: 'Technical', color: '#3b82f6' },
    { name: 'Sales', color: '#10b981' },
    { name: 'Support', color: '#8b5cf6' }
  ];
  const rows = defaults.map((c) => ({ ...c, org_id: orgId }));
  // Upsert by (org_id, name) unique constraint if present
  const { data, error } = await supabase
    .from('ticket_categories')
    .upsert(rows, { onConflict: 'org_id,name' })
    .select('*');
  if (error) return res.status(500).json({ error: error.message });
  res.json({ seeded: true, categories: data || [] });
}));

// PATCH /api/tickets/:id - update ticket
app.patch('/api/tickets/:id', authenticate, wrapRoute('/api/tickets/:id', 'PATCH', async (req, res) => {
  const id = req.params.id;
  const { data: ticket, error: tErr } = await supabase.from('tickets').select('id, org_id').eq('id', id).single();
  if (tErr || !ticket) return res.status(404).json({ error: 'not_found' });
  if (ticket.org_id !== req.user.org_id) return res.status(403).json({ error: 'forbidden' });
  const allowed = {};
  for (const k of ['status', 'priority', 'assigned_agent_id', 'title', 'description']) {
    if (req.body && Object.prototype.hasOwnProperty.call(req.body, k)) allowed[k] = req.body[k];
  }
  if (Object.keys(allowed).length === 0) return res.status(400).json({ error: 'no_updates' });
  const { data, error } = await supabase.from('tickets').update(allowed).eq('id', id).select('*').single();
  if (error) return res.status(500).json({ error: error.message });
  await redis.publish(`tickets:org:${ticket.org_id}`, JSON.stringify({ type: 'updated', ticket: data }));
  res.json(data);
}));

// POST /api/tickets/:id/message - add message and enqueue AI workflow
app.post('/api/tickets/:id/message', authenticate, wrapRoute('/api/tickets/:id/message', 'POST', async (req, res) => {
  const id = req.params.id;
  const { content } = req.body || {};
  if (!content) return res.status(400).json({ error: 'content required' });

  const { data: ticket, error: tErr } = await supabase.from('tickets').select('id, org_id').eq('id', id).single();
  if (tErr || !ticket) return res.status(404).json({ error: 'not found' });
  if (ticket.org_id !== req.user.org_id) return res.status(403).json({ error: 'forbidden' });

  const { data: msg, error: iErr } = await supabase.from('ticket_messages').insert({
    ticket_id: id,
    org_id: ticket.org_id,
    user_id: req.user.id,
    role: 'user',
    content
  }).select('*').single();
  if (iErr) return res.status(500).json({ error: iErr.message });

  // Trigger automation flows
  await redis.lpush('jobs:ai_suggest_reply', JSON.stringify({ ticket_id: id, org_id: ticket.org_id, message_id: msg.id, content }));
  auditLog('ticket_message_added', { correlationId: req.correlationId, userId: req.user.id, orgId: ticket.org_id, route: '/api/tickets/:id/message', extra: { ticketId: id } });
  
  // Trigger ticket triage automation
  try {
    await axios.post(`${AUTOMATION_SERVICE_URL}/webhooks/chat/message`, {
      org_id: ticket.org_id,
      ticket_id: id,
      customer_id: req.user.id,
      message: content,
      channel: 'web',
      meta: { user_email: req.user.email }
    });
  } catch (error) {
    console.warn('Failed to trigger ticket triage automation:', error.message);
  }
  
  await redis.publish(`tickets:org:${ticket.org_id}`, JSON.stringify({ type: 'message', ticket_id: id, message: msg }));
  res.status(202).json({ queued: true, message: msg });
}));

// Alias: POST /api/tickets/:id/messages
app.post('/api/tickets/:id/messages', authenticate, wrapRoute('/api/tickets/:id/messages', 'POST', async (req, res) => {
  const id = req.params.id;
  const { content } = req.body || {};
  if (!content) return res.status(400).json({ error: 'content required' });

  const { data: ticket, error: tErr } = await supabase.from('tickets').select('id, org_id').eq('id', id).single();
  if (tErr || !ticket) return res.status(404).json({ error: 'not found' });
  if (ticket.org_id !== req.user.org_id) return res.status(403).json({ error: 'forbidden' });

  const { data: msg, error: iErr } = await supabase.from('ticket_messages').insert({
    ticket_id: id,
    org_id: ticket.org_id,
    user_id: req.user.id,
    role: 'user',
    content
  }).select('*').single();
  if (iErr) return res.status(500).json({ error: iErr.message });

  // Trigger automation flows
  await redis.lpush('jobs:ai_suggest_reply', JSON.stringify({ ticket_id: id, org_id: ticket.org_id, message_id: msg.id, content }));
  
  // Trigger ticket triage automation
  try {
    await axios.post(`${AUTOMATION_SERVICE_URL}/webhooks/chat/message`, {
      org_id: ticket.org_id,
      ticket_id: id,
      customer_id: req.user.id,
      message: content,
      channel: 'web',
      meta: { user_email: req.user.email }
    });
  } catch (error) {
    console.warn('Failed to trigger ticket triage automation:', error.message);
  }
  
  // Also enqueue AI suggestion
  await redis.lpush('jobs:ai_suggest_reply', JSON.stringify({ ticket_id: id, org_id: ticket.org_id, message_id: msg.id, content }));
  res.status(202).json({ queued: true, message: msg });
}));

// POST /api/orchestrator/suggest-reply - call orchestrator
app.post('/api/orchestrator/suggest-reply', authenticate, wrapRoute('/api/orchestrator/suggest-reply', 'POST', async (req, res) => {
  const { message, context } = req.body || {};
  if (!message) return res.status(400).json({ error: 'message required' });
  try {
    const { data } = await axios.post(`${ORCHESTRATOR_URL}/suggest-reply`, { message, context }, { timeout: 30000 });
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: 'orchestrator_unavailable' });
  }
}));

// POST /api/documents/ingest - create document row and queue job
app.post('/api/documents/ingest', authenticate, wrapRoute('/api/documents/ingest', 'POST', async (req, res) => {
  const { title, text, source_url } = req.body || {};
  if (!title || !text) return res.status(400).json({ error: 'title and text required' });
  const { data: doc, error } = await supabase.from('documents').insert({
    org_id: req.user.org_id,
    title,
    source_url: source_url || null,
    token_count: text.length
  }).select('*').single();
  if (error) return res.status(500).json({ error: error.message });

  await redis.lpush('jobs:ingest', JSON.stringify({ document_id: doc.id, org_id: req.user.org_id, text }));
  res.status(202).json({ queued: true, document: doc });
}));

// --- AI endpoints ---
// POST /api/ai/ask - non-streaming suggestion via orchestrator
app.post('/api/ai/ask', authenticate, wrapRoute('/api/ai/ask', 'POST', async (req, res) => {
  const { prompt, context } = req.body || {};
  if (!prompt) return res.status(400).json({ error: 'prompt required' });
  try {
    const { data } = await axios.post(`${ORCHESTRATOR_URL}/suggest-reply`, { message: prompt, context }, { timeout: 30000 });
    res.json({ reply: data?.reply || data || '' });
  } catch (e) {
    res.status(500).json({ error: 'ai_unavailable' });
  }
}));

// GET /api/ai/stream - SSE stream of AI tokens (demo or proxy-able)
app.get('/api/ai/stream', authenticate, wrapRoute('/api/ai/stream', 'GET', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const chunks = ['Thinking', ' about', ' your', ' request', '...', ' Here\'s', ' a', ' suggestion.'];
  let i = 0;
  const interval = setInterval(() => {
    if (i >= chunks.length) {
      res.write(`event: end\n`);
      res.write(`data: {"done":true}\n\n`);
      clearInterval(interval);
      res.end();
    } else {
      res.write(`data: {"token":"${chunks[i]}"}\n\n`);
      i += 1;
    }
  }, 400);

  req.on('close', () => {
    clearInterval(interval);
  });
}));

// RAG search endpoint: GET /api/documents/search?q=...&topK=5
app.get('/api/documents/search', authenticate, wrapRoute('/api/documents/search', 'GET', async (req, res) => {
  try {
    const q = (req.query.q || '').toString();
    const topK = parseInt(req.query.topK || '5', 10);
    if (!q) return res.json({ results: [] });
    // Simple relevance using recent documents, to be replaced by orchestrator RAG if needed
    const { data, error } = await supabase
      .from('documents')
      .select('id,title,source_url,token_count,meta')
      .eq('org_id', req.user.org_id)
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) return res.json({ results: [] });
    // Rank by naive score: title/meta.summary contains query
    const results = (data || [])
      .map(d => ({
        ...d,
        score: ((d.title || '').toLowerCase().includes(q.toLowerCase()) ? 2 : 0) + ((d.meta?.summary || '').toLowerCase().includes(q.toLowerCase()) ? 1 : 0)
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, Math.max(1, topK));
    res.json({ results });
  } catch (_e) {
    res.json({ results: [] });
  }
}));

// --- Activepieces proxy ---
const AP_BASE = process.env.AP_BACKEND_URL || 'http://activepieces:80';

// GET /api/automations/flows
app.get('/api/automations/flows', authenticate, wrapRoute('/api/automations/flows', 'GET', async (_req, res) => {
  try {
    const { data } = await axios.get(`${AP_BASE}/v1/flows`, { timeout: 15000 });
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: 'activepieces_unavailable' });
  }
}));

// POST /api/automations/flows/:id/start
app.post('/api/automations/flows/:id/start', authenticate, wrapRoute('/api/automations/flows/:id/start', 'POST', async (req, res) => {
  const { id } = req.params;
  try {
    const { data } = await axios.post(`${AP_BASE}/v1/flows/${id}/start`, {}, { timeout: 15000 });
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: 'activepieces_unavailable' });
  }
}));

// POST /api/automations/flows/:id/stop
app.post('/api/automations/flows/:id/stop', authenticate, wrapRoute('/api/automations/flows/:id/stop', 'POST', async (req, res) => {
  const { id } = req.params;
  try {
    const { data } = await axios.post(`${AP_BASE}/v1/flows/${id}/stop`, {}, { timeout: 15000 });
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: 'activepieces_unavailable' });
  }
}));

// GET /api/automations/executions
app.get('/api/automations/executions', authenticate, wrapRoute('/api/automations/executions', 'GET', async (_req, res) => {
  try {
    const { data } = await axios.get(`${AP_BASE}/v1/executions`, { timeout: 15000 });
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: 'activepieces_unavailable' });
  }
}));

// --- Marketing proxy (Mautic-like) ---
// GET /api/marketing?endpoint=contacts|campaigns
app.get('/api/marketing', authenticate, wrapRoute('/api/marketing', 'GET', async (req, res) => {
  const endpoint = (req.query.endpoint || 'contacts').toString();
  // Placeholder demo data; replace with real upstream calls if configured
  if (endpoint === 'contacts') {
    const contacts = {
      1: { id: 1, firstname: 'John', lastname: 'Doe', email: 'john.doe@example.com', company: 'Tech Corp', phone: '+1-555-0123', points: 150, last_active: new Date(Date.now() - 2*60*60*1000).toISOString(), date_added: new Date(Date.now() - 7*24*60*60*1000).toISOString() },
      2: { id: 2, firstname: 'Jane', lastname: 'Smith', email: 'jane.smith@example.com', company: 'Design Studio', phone: '+1-555-0124', points: 200, last_active: new Date(Date.now() - 30*60*1000).toISOString(), date_added: new Date(Date.now() - 3*24*60*60*1000).toISOString() }
    };
    return res.json({ contacts, total: Object.keys(contacts).length, fallback: true });
  }
  if (endpoint === 'campaigns') {
    const campaigns = {
      100: { id: 100, name: 'Welcome Series', status: 'active', subscribers: 1200, open_rate: 42, click_rate: 9 },
      101: { id: 101, name: 'Product Launch', status: 'paused', subscribers: 860, open_rate: 35, click_rate: 7 }
    };
    return res.json({ campaigns, fallback: true });
  }
  return res.status(400).json({ error: 'unsupported endpoint' });
}));

// --- Analytics aggregator ---
// GET /api/analytics/overview
app.get('/api/analytics/overview', authenticate, wrapRoute('/api/analytics/overview', 'GET', async (req, res) => {
  try {
    const orgId = req.user.org_id;
    // Basic counts from Supabase where available; fall back to zeros
    const [ticketsCount, callsCount] = await Promise.all([
      supabase.from('tickets').select('id', { count: 'exact', head: true }).eq('org_id', orgId),
      supabase.from('calls').select('id', { count: 'exact', head: true }).eq('org_id', orgId)
    ]);
    const overview = {
      tickets_total: ticketsCount.count || 0,
      calls_total: callsCount.count || 0,
      ai_usage_today: Math.floor(Math.random() * 50),
      crm_leads_total: Math.floor(Math.random() * 2000) + 100,
    };
    res.json(overview);
  } catch (_e) {
    res.json({ tickets_total: 0, calls_total: 0, ai_usage_today: 0, crm_leads_total: 0 });
  }
}));

// GET /api/analytics/tickets?period=7d|30d|90d
app.get('/api/analytics/tickets', authenticate, wrapRoute('/api/analytics/tickets', 'GET', async (req, res) => {
  const period = (req.query.period || '7d').toString();
  const days = period === '30d' ? 30 : period === '90d' ? 90 : 7;
  const series = Array.from({ length: days }).map((_, i) => ({
    date: new Date(Date.now() - (days - 1 - i) * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    opened: Math.floor(Math.random() * 20),
    resolved: Math.floor(Math.random() * 18),
  }));
  res.json({ period, series });
}));

// Dashboard: recent activity (org scoped)
app.get('/api/dashboard/recent-activity', authenticate, wrapRoute('/api/dashboard/recent-activity', 'GET', async (req, res) => {
  if (!supabase) return res.json({ activities: [] });
  try {
    const { data, error } = await supabase
      .from('recent_activities')
      .select('*')
      .eq('org_id', req.user.org_id)
      .order('created_at', { ascending: false })
      .limit(8);
    if (error) {
      return res.json({ activities: [] });
    }
    return res.json({ activities: data || [] });
  } catch {
    return res.json({ activities: [] });
  }
}));

// Dashboard: team members (org scoped)
app.get('/api/dashboard/team-members', authenticate, wrapRoute('/api/dashboard/team-members', 'GET', async (req, res) => {
  if (!supabase) return res.json({ members: [] });
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, first_name, last_name, last_login, is_active')
      .eq('org_id', req.user.org_id)
      .neq('id', req.user.id)
      .limit(10);
    if (error) return res.json({ members: [] });
    return res.json({ members: data || [] });
  } catch {
    return res.json({ members: [] });
  }
}));

// GET /api/analytics/calls?period=7d|30d|90d
app.get('/api/analytics/calls', authenticate, wrapRoute('/api/analytics/calls', 'GET', async (req, res) => {
  const period = (req.query.period || '7d').toString();
  const days = period === '30d' ? 30 : period === '90d' ? 90 : 7;
  const series = Array.from({ length: days }).map((_, i) => ({
    date: new Date(Date.now() - (days - 1 - i) * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    total: Math.floor(Math.random() * 15),
    success_rate: Math.floor(Math.random() * 40) + 60,
  }));
  res.json({ period, series });
}));

// --- Settings API --- matches src/lib/api.ts contracts
// GET /api/settings/profile
app.get('/api/settings/profile', authenticate, wrapRoute('/api/settings/profile', 'GET', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, first_name, last_name, email, org_id')
      .eq('id', req.user.id)
      .single();
    if (error && error.code !== 'PGRST116') {
      return res.status(500).json({ error: error.message });
    }
    const profile = data || { first_name: '', last_name: '', email: req.user.email };
    res.json(profile);
  } catch (_e) {
    res.json({ first_name: '', last_name: '', email: req.user.email });
  }
}));

// PATCH /api/settings/profile
app.patch('/api/settings/profile', authenticate, wrapRoute('/api/settings/profile', 'PATCH', async (req, res) => {
  const { name, email } = req.body || {};
  const [first_name, ...rest] = (name || '').split(' ');
  const last_name = rest.join(' ');
  try {
    const { data, error } = await supabase
      .from('profiles')
      .upsert({ id: req.user.id, first_name: first_name || null, last_name: last_name || null, email: email || req.user.email })
      .select('*')
      .single();
    if (error) return res.status(500).json({ error: error.message });
    res.json({ ok: true, profile: data });
  } catch (_e) {
    res.json({ ok: true });
  }
}));

// GET /api/settings/company
app.get('/api/settings/company', authenticate, wrapRoute('/api/settings/company', 'GET', async (req, res) => {
  try {
    if (!req.user.org_id) return res.json({ name: 'FixiDesk', domain: 'localhost', logo: null });
    const { data, error } = await supabase
      .from('organizations')
      .select('id, name, domain, logo_url')
      .eq('id', req.user.org_id)
      .single();
    if (error && error.code !== 'PGRST116') {
      return res.status(500).json({ error: error.message });
    }
    const company = data ? { name: data.name, domain: data.domain, logo: data.logo_url } : { name: 'FixiDesk', domain: 'localhost', logo: null };
    res.json(company);
  } catch (_e) {
    res.json({ name: 'FixiDesk', domain: 'localhost', logo: null });
  }
}));

// PATCH /api/settings/company
app.patch('/api/settings/company', authenticate, wrapRoute('/api/settings/company', 'PATCH', async (req, res) => {
  const { name, domain, logo } = req.body || {};
  try {
    if (!req.user.org_id) return res.status(400).json({ error: 'no_org' });
    const { data, error } = await supabase
      .from('organizations')
      .upsert({ id: req.user.org_id, name, domain, logo_url: logo || null })
      .select('id, name, domain, logo_url')
      .single();
    if (error) return res.status(500).json({ error: error.message });
    res.json({ ok: true, company: { name: data.name, domain: data.domain, logo: data.logo_url } });
  } catch (_e) {
    res.json({ ok: true });
  }
}));

// GET /api/settings/integrations
app.get('/api/settings/integrations', authenticate, wrapRoute('/api/settings/integrations', 'GET', async (_req, res) => {
  // Return defaults for now; can be sourced from DB later
  res.json({
    chatwoot: true,
    tiledesk: false,
    espocrm: true,
    mautic: true,
    activepieces: true,
    supabase: true,
  });
}));

// PATCH /api/settings/integrations/:integration
app.patch('/api/settings/integrations/:integration', authenticate, wrapRoute('/api/settings/integrations/:integration', 'PATCH', async (req, res) => {
  const { integration } = req.params;
  const { enabled } = req.body || {};
  // Accept and acknowledge; persistence can be added later
  res.json({ ok: true, integration, enabled: !!enabled });
}));

// Billing stubs
app.get('/api/settings/billing', authenticate, wrapRoute('/api/settings/billing', 'GET', async (_req, res) => {
  res.json({ plan: 'free', seats: 5, usage: { tickets: 0, ai_calls: 0 } });
}));
app.post('/api/settings/billing/plan', authenticate, wrapRoute('/api/settings/billing/plan', 'POST', async (req, res) => {
  const { plan } = req.body || {};
  res.json({ ok: true, plan: plan || 'free' });
}));

// --- Automation Webhook Endpoints ---

// POST /api/automation/onboard - trigger organization onboarding
app.post('/api/automation/onboard', authenticate, wrapRoute('/api/automation/onboard', 'POST', async (req, res) => {
  const { org_name, country } = req.body || {};
  if (!org_name) return res.status(400).json({ error: 'org_name required' });
  
  try {
    await axios.post(`${AUTOMATION_SERVICE_URL}/webhooks/onboard`, {
      org_name,
      user_id: req.user.id,
      country: country || 'US'
    });
    res.json({ success: true, message: 'Onboarding automation triggered' });
  } catch (error) {
    console.error('Failed to trigger onboarding automation:', error.message);
    res.status(500).json({ error: 'automation_service_unavailable' });
  }
}));

// POST /api/automation/escalate - trigger escalation to human
app.post('/api/automation/escalate', authenticate, wrapRoute('/api/automation/escalate', 'POST', async (req, res) => {
  const { ticket_id, reason } = req.body || {};
  if (!ticket_id) return res.status(400).json({ error: 'ticket_id required' });
  
  try {
    await axios.post(`${AUTOMATION_SERVICE_URL}/webhooks/escalate`, {
      ticket_id,
      org_id: req.user.org_id,
      reason: reason || 'manual_escalation',
      escalated_by: req.user.id
    });
    res.json({ success: true, message: 'Escalation automation triggered' });
  } catch (error) {
    console.error('Failed to trigger escalation automation:', error.message);
    res.status(500).json({ error: 'automation_service_unavailable' });
  }
}));

// Usage metering tables (virtual): increment counters per org
app.post('/api/usage/increment', authenticate, wrapRoute('/api/usage/increment', 'POST', async (req, res) => {
  try {
    const { metric = 'ai_tokens', amount = 1 } = req.body || {};
    await redis.incrby(`usage:${req.user.org_id}:${metric}`, amount);
    // Persist usage event and counters to Supabase (best-effort)
    try {
      await supabase.from('usage_events').insert({
        org_id: req.user.org_id,
        user_id: req.user.id,
        metric,
        amount,
        correlation_id: req.correlationId,
        created_at: new Date().toISOString()
      });
      // Upsert counter
      const existing = await supabase
        .from('usage_counters')
        .select('org_id, metrics')
        .eq('org_id', req.user.org_id)
        .single();
      const metrics = existing?.data?.metrics || {};
      metrics[metric] = (metrics[metric] || 0) + Number(amount);
      await supabase
        .from('usage_counters')
        .upsert({ org_id: req.user.org_id, metrics })
        .select('*')
        .single();
    } catch {}
    res.json({ ok: true });
  } catch {
    res.json({ ok: false });
  }
}));

app.get('/api/usage/summary', authenticate, wrapRoute('/api/usage/summary', 'GET', async (req, res) => {
  try {
    const keys = ['ai_calls', 'ai_tokens', 'automation_runs'];
    const values = await Promise.all(keys.map(k => redis.get(`usage:${req.user.org_id}:${k}`)));
    const result = Object.fromEntries(keys.map((k, i) => [k, Number(values[i] || 0)]));
    res.json(result);
  } catch {
    res.json({});
  }
}));

// Billing summary endpoint
app.get('/api/billing/usage', authenticate, wrapRoute('/api/billing/usage', 'GET', async (req, res) => {
  try {
    const keys = ['ai_calls', 'ai_tokens', 'automation_runs'];
    const values = await Promise.all(keys.map(k => redis.get(`usage:${req.user.org_id}:${k}`)));
    const meters = Object.fromEntries(keys.map((k, i) => [k, Number(values[i] || 0)]));
    res.json({ org_id: req.user.org_id, meters });
  } catch {
    res.json({ org_id: req.user.org_id, meters: {} });
  }
}));

// POST /api/automation/ai/approve - approve AI suggestion
app.post('/api/automation/ai/approve', authenticate, wrapRoute('/api/automation/ai/approve', 'POST', async (req, res) => {
  const { suggestion_id, ticket_id } = req.body || {};
  if (!suggestion_id || !ticket_id) return res.status(400).json({ error: 'suggestion_id and ticket_id required' });
  
  try {
    await axios.post(`${AUTOMATION_SERVICE_URL}/webhooks/ai/approve`, {
      suggestion_id,
      ticket_id,
      org_id: req.user.org_id,
      approved_by: req.user.id
    });
    res.json({ success: true, message: 'AI suggestion approved and sent' });
  } catch (error) {
    console.error('Failed to approve AI suggestion:', error.message);
    res.status(500).json({ error: 'automation_service_unavailable' });
  }
}));

// POST /api/automation/leads/enrich - trigger lead enrichment
app.post('/api/automation/leads/enrich', authenticate, wrapRoute('/api/automation/leads/enrich', 'POST', async (req, res) => {
  const { lead_id, email } = req.body || {};
  if (!lead_id || !email) return res.status(400).json({ error: 'lead_id and email required' });
  
  try {
    await axios.post(`${AUTOMATION_SERVICE_URL}/webhooks/leads/new`, {
      lead_id,
      email,
      org_id: req.user.org_id
    });
    res.json({ success: true, message: 'Lead enrichment automation triggered' });
  } catch (error) {
    console.error('Failed to trigger lead enrichment:', error.message);
    res.status(500).json({ error: 'automation_service_unavailable' });
  }
}));

// Webhook endpoints for external services (no auth required)

// POST /webhooks/telephony/call - Telnyx/Twilio call events
app.post('/webhooks/telephony/call', wrapRoute('/webhooks/telephony/call', 'POST', async (req, res) => {
  try {
    // Forward to automation service
    await axios.post(`${AUTOMATION_SERVICE_URL}/webhooks/telephony/call`, req.body, { headers: INTERNAL_TOKEN ? { 'x-internal-token': INTERNAL_TOKEN } : {} });
    res.json({ success: true });
  } catch (error) {
    console.error('Failed to forward call webhook:', error.message);
    res.status(500).json({ error: 'webhook_forward_failed' });
  }
}));

// POST /webhooks/telephony/recording - Call recording events
app.post('/webhooks/telephony/recording', wrapRoute('/webhooks/telephony/recording', 'POST', async (req, res) => {
  try {
    // Forward to automation service
    await axios.post(`${AUTOMATION_SERVICE_URL}/webhooks/telephony/recording`, req.body, { headers: INTERNAL_TOKEN ? { 'x-internal-token': INTERNAL_TOKEN } : {} });
    res.json({ success: true });
  } catch (error) {
    console.error('Failed to forward recording webhook:', error.message);
    res.status(500).json({ error: 'webhook_forward_failed' });
  }
}));

// Forward telephony transcripts
app.post('/webhooks/telephony/transcript', wrapRoute('/webhooks/telephony/transcript', 'POST', async (req, res) => {
  try {
    await axios.post(`${AUTOMATION_SERVICE_URL}/webhooks/telephony/transcript`, req.body, { headers: INTERNAL_TOKEN ? { 'x-internal-token': INTERNAL_TOKEN } : {} });
    res.json({ success: true });
  } catch (error) {
    console.error('Failed to forward transcript webhook:', error.message);
    res.status(500).json({ error: 'webhook_forward_failed' });
  }
}));

// POST /webhooks/mautic/event - Mautic campaign events
app.post('/webhooks/mautic/event', wrapRoute('/webhooks/mautic/event', 'POST', async (req, res) => {
  try {
    // Forward to automation service
    await axios.post(`${AUTOMATION_SERVICE_URL}/webhooks/mautic/event`, req.body, { headers: INTERNAL_TOKEN ? { 'x-internal-token': INTERNAL_TOKEN } : {} });
    res.json({ success: true });
  } catch (error) {
    console.error('Failed to forward Mautic webhook:', error.message);
    res.status(500).json({ error: 'webhook_forward_failed' });
  }
}));

// POST /webhooks/chatwoot/message - Chatwoot message events
app.post('/webhooks/chatwoot/message', wrapRoute('/webhooks/chatwoot/message', 'POST', async (req, res) => {
  try {
    // Forward to automation service for ticket triage
    await axios.post(`${AUTOMATION_SERVICE_URL}/webhooks/chat/message`, req.body, { headers: INTERNAL_TOKEN ? { 'x-internal-token': INTERNAL_TOKEN } : {} });
    res.json({ success: true });
  } catch (error) {
    console.error('Failed to forward Chatwoot webhook:', error.message);
    res.status(500).json({ error: 'webhook_forward_failed' });
  }
}));

// Twilio voice webhook returning TwiML to start media stream
app.post('/webhooks/twilio/voice', wrapRoute('/webhooks/twilio/voice', 'POST', async (_req, res) => {
  const twiml = `<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n  <Connect>\n    <Stream url="${STREAM_URL}" />\n  </Connect>\n</Response>`;
  res.set('Content-Type', 'application/xml');
  res.send(twiml);
}));

// Error handling middleware (must be last)
app.use(errorLogger);
app.use((err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const message = process.env.NODE_ENV === 'production' 
    ? (statusCode === 500 ? 'Internal server error' : err.message)
    : err.message;
  
  res.status(statusCode).json({
    error: message,
    code: err.code || 'INTERNAL_ERROR',
    correlationId: req.correlationId
  });
});

// Metrics endpoint
app.get('/metrics', metricsHandler);

// Health check endpoint
app.get('/health', (req, res) => {
  const memUsage = process.memoryUsage();
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: {
      rss: Math.round(memUsage.rss / 1024 / 1024),
      heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024),
      heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024)
    },
    version: process.env.npm_package_version || '1.0.0'
  });
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    logger.info('Process terminated');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  server.close(() => {
    logger.info('Process terminated');
    process.exit(0);
  });
});

const server = app.listen(PORT, () => {
  logger.info(`API server started on port ${PORT}`, {
    environment: process.env.NODE_ENV,
    port: PORT,
    timestamp: new Date().toISOString()
  });
  
  // Start metrics collection
  startMetricsCollection(null, redis);
});

module.exports = app;
