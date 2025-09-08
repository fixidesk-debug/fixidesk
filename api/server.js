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
      .select('id, user_id, first_name, last_name, email')
      .eq('user_id', req.user.id)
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
      .upsert({ user_id: req.user.id, first_name: first_name || null, last_name: last_name || null, email: email || req.user.email })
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

// Twilio voice webhook returning TwiML to start media stream
app.post('/webhooks/twilio/voice', wrapRoute('/webhooks/twilio/voice', 'POST', async (_req, res) => {
  const twiml = `<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n  <Connect>\n    <Stream url="${STREAM_URL}" />\n  </Connect>\n</Response>`;
  res.set('Content-Type', 'application/xml');
  res.send(twiml);
}));

app.listen(PORT, () => {
  console.log(JSON.stringify({ level: 'info', msg: `API listening on ${PORT}` }));
});
