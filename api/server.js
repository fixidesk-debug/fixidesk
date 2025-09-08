import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';
import Redis from 'ioredis';
import axios from 'axios';
import client from 'prom-client';

const PORT = process.env.API_PORT ? Number(process.env.API_PORT) : 8080;
const REDIS_URL = process.env.REDIS_URL || 'redis://redis:6379';
const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL || 'http://orchestrator:8787';
const STREAM_URL = process.env.STREAM_URL || 'ws://orchestrator:8787/voice';

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.warn('Warning: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not set. API will not be able to access database.');
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const redis = new Redis(REDIS_URL);

const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Metrics
const collectDefaultMetrics = client.collectDefaultMetrics;
collectDefaultMetrics();
const httpReqs = new client.Counter({ name: 'api_http_requests_total', help: 'HTTP requests total', labelNames: ['route', 'method', 'status'] });

app.get('/health', (_req, res) => res.json({ ok: true }));
app.get('/metrics', async (_req, res) => { res.set('Content-Type', client.register.contentType); res.end(await client.register.metrics()); });

// Auth middleware verifying Supabase JWT
async function authenticate(req, res, next) {
  try {
    const auth = req.headers['authorization'] || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token) return res.status(401).json({ error: 'missing token' });

    // Verify via Supabase
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) return res.status(401).json({ error: 'invalid token' });

    const user = data.user;
    // Fetch profile for org mapping
    const { data: profile } = await supabase.from('profiles').select('id, org_id').eq('user_id', user.id).single();
    req.user = { id: user.id, email: user.email, org_id: profile?.org_id || null };
    next();
  } catch (e) {
    return res.status(401).json({ error: 'unauthorized' });
  }
}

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

// Twilio voice webhook returning TwiML to start media stream
app.post('/webhooks/twilio/voice', wrapRoute('/webhooks/twilio/voice', 'POST', async (_req, res) => {
  const twiml = `<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n  <Connect>\n    <Stream url="${STREAM_URL}" />\n  </Connect>\n</Response>`;
  res.set('Content-Type', 'application/xml');
  res.send(twiml);
}));

app.listen(PORT, () => {
  console.log(JSON.stringify({ level: 'info', msg: `API listening on ${PORT}` }));
});
