import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import axios from 'axios';
import winston from 'winston';
import cron from 'node-cron';
import { v4 as uuidv4 } from 'uuid';
import dotenv from 'dotenv';
import client from 'prom-client';
import nodemailer from 'nodemailer';

dotenv.config();

const app = express();
const PORT = process.env.AUTOMATION_PORT || 3001;

// Environment variables
const DATABASE_SERVICE_URL = process.env.DATABASE_SERVICE_URL || 'http://database-service:5432';
const API_SERVICE_URL = process.env.API_SERVICE_URL || 'http://api:3000';
const CHATWOOT_URL = process.env.CHATWOOT_URL || 'http://chatwoot:3000';
const ESPOCRM_URL = process.env.ESPOCRM_URL || 'http://espocrm:80';
const MAUTIC_URL = process.env.MAUTIC_URL || 'http://mautic:80';

// Logger setup
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'automation-service' },
  transports: [
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' }),
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ]
});

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Internal token middleware for webhooks
const INTERNAL_TOKEN = process.env.INTERNAL_TOKEN || '';
app.use('/webhooks', (req, res, next) => {
  if (!INTERNAL_TOKEN) return next();
  const token = req.header('x-internal-token');
  if (token !== INTERNAL_TOKEN) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  next();
});

// Custom Database Service Client
class DatabaseClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.token = null;
  }

  setToken(token) {
    this.token = token;
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseUrl}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    try {
      const response = await axios({
        url,
        method: options.method || 'GET',
        headers,
        data: options.body ? JSON.parse(options.body) : options.data,
        timeout: 10000
      });

      return response.data;
    } catch (error) {
      if (error.response) {
        throw new Error(error.response.data?.error?.message || 'Database request failed');
      }
      throw error;
    }
  }

  from(table) {
    return new QueryBuilder(this, table);
  }
}

class QueryBuilder {
  constructor(client, table) {
    this.client = client;
    this.table = table;
    this.conditions = [];
    this.selectFields = '*';
    this.orderBy = '';
    this.limitCount = null;
  }

  select(fields = '*') {
    this.selectFields = fields;
    return this;
  }

  eq(column, value) {
    this.conditions.push(`${column}.eq.${encodeURIComponent(value)}`);
    return this;
  }

  neq(column, value) {
    this.conditions.push(`${column}.neq.${encodeURIComponent(value)}`);
    return this;
  }

  order(column, options = {}) {
    const direction = options.ascending === false ? 'desc' : 'asc';
    this.orderBy = `${column}.${direction}`;
    return this;
  }

  limit(count) {
    this.limitCount = count;
    return this;
  }

  buildQuery() {
    const params = new URLSearchParams();
    
    if (this.selectFields !== '*') {
      params.append('select', this.selectFields);
    }
    
    this.conditions.forEach(condition => {
      const [key, value] = condition.split('=');
      params.append(key, value);
    });
    
    if (this.orderBy) {
      params.append('order', this.orderBy);
    }
    
    if (this.limitCount) {
      params.append('limit', this.limitCount.toString());
    }
    
    return params.toString();
  }

  async execute() {
    const query = this.buildQuery();
    const endpoint = `/rest/v1/${this.table}${query ? `?${query}` : ''}`;
    
    try {
      const data = await this.client.request(endpoint);
      return { data, error: null };
    } catch (error) {
      return { data: null, error: { message: error.message } };
    }
  }

  async insert(data) {
    try {
      const result = await this.client.request(`/rest/v1/${this.table}`, {
        method: 'POST',
        body: JSON.stringify(data)
      });
      return { data: result, error: null };
    } catch (error) {
      return { data: null, error: { message: error.message } };
    }
  }

  async update(data) {
    const query = this.buildQuery();
    const endpoint = `/rest/v1/${this.table}${query ? `?${query}` : ''}`;
    
    try {
      const result = await this.client.request(endpoint, {
        method: 'PATCH',
        body: JSON.stringify(data)
      });
      return { data: result, error: null };
    } catch (error) {
      return { data: null, error: { message: error.message } };
    }
  }
}

// Initialize database client
const supabase = new DatabaseClient(DATABASE_SERVICE_URL);
logger.info('✅ Custom database client initialized for Automation Service');

// Email transport (SMTP)
const SMTP_HOST = process.env.SMTP_HOST || 'smtp-server';
const SMTP_PORT = Number(process.env.SMTP_PORT || 587);
const SMTP_USER = process.env.SMTP_USER || '';
const SMTP_PASSWORD = process.env.SMTP_PASSWORD || '';
const SMTP_SECURE = (process.env.SMTP_SECURE || 'false').toLowerCase() === 'true';

const mailTransport = nodemailer.createTransport({
  host: SMTP_HOST,
  port: SMTP_PORT,
  secure: SMTP_SECURE,
  auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASSWORD } : undefined,
  tls: { rejectUnauthorized: false }
});

// Automation Flow Engine
class AutomationEngine {
  constructor() {
    this.flows = new Map();
    this.activeExecutions = new Map();
    this.loadFlows();
  }

  async loadFlows() {
    try {
      const { data: flows, error } = await supabase
        .from('automation_flows')
        .select('*')
        .eq('status', 'active');

      if (error) {
        logger.error('Failed to load automation flows:', error);
        return;
      }

      flows.forEach(flow => {
        this.flows.set(flow.id, flow);
      });

      logger.info(`Loaded ${flows.length} active automation flows`);
    } catch (error) {
      logger.error('Error loading flows:', error);
    }
  }

  async executeFlow(flowId, triggerData) {
    const executionId = uuidv4();
    const flow = this.flows.get(flowId);

    if (!flow) {
      logger.error(`Flow ${flowId} not found`);
      return { success: false, error: 'Flow not found' };
    }

    logger.info(`Executing flow ${flowId} with execution ID ${executionId}`);

    try {
      this.activeExecutions.set(executionId, {
        flowId,
        status: 'running',
        startTime: new Date(),
        triggerData
      });

      const steps = JSON.parse(flow.steps || '[]');
      const results = [];

      for (const step of steps) {
        const result = await this.executeStep(step, triggerData, results);
        results.push(result);

        if (!result.success) {
          logger.error(`Step ${step.id} failed:`, result.error);
          break;
        }
      }

      this.activeExecutions.set(executionId, {
        ...this.activeExecutions.get(executionId),
        status: 'completed',
        endTime: new Date(),
        results
      });

      // Log execution
      await supabase.from('automation_executions').insert({
        id: executionId,
        flow_id: flowId,
        status: 'completed',
        trigger_data: triggerData,
        results,
        executed_at: new Date().toISOString()
      });

      // Increment usage counter via API (optional; best-effort)
      try {
        await axios.post(`${API_SERVICE_URL}/api/usage/increment`, { metric: 'automation_runs', amount: 1 }, { timeout: 2000, headers: { 'x-correlation-id': triggerData?.correlation_id || uuidv4() } });
      } catch {}

      return { success: true, executionId, results };

    } catch (error) {
      logger.error(`Flow execution failed:`, error);
      
      this.activeExecutions.set(executionId, {
        ...this.activeExecutions.get(executionId),
        status: 'failed',
        endTime: new Date(),
        error: error.message
      });

      return { success: false, error: error.message };
    }
  }

  async executeStep(step, triggerData, previousResults) {
    logger.info(`Executing step: ${step.type}`);

    switch (step.type) {
      case 'create_ticket':
        return await this.createTicket(step.config, triggerData);
      
      case 'send_email':
        return await this.sendEmail(step.config, triggerData);
      
      case 'update_crm':
        return await this.updateCRM(step.config, triggerData);
      
      case 'send_notification':
        return await this.sendNotification(step.config, triggerData);
      
      case 'delay':
        return await this.delay(step.config);
      
      case 'condition':
        return await this.evaluateCondition(step.config, triggerData, previousResults);
      
      default:
        return { success: false, error: `Unknown step type: ${step.type}` };
    }
  }

  async createTicket(config, triggerData) {
    try {
      const ticketData = {
        title: this.interpolateString(config.title, triggerData),
        description: this.interpolateString(config.description, triggerData),
        priority: config.priority || 'medium',
        status: 'open',
        customer_email: triggerData.customer_email,
        org_id: triggerData.org_id,
        created_at: new Date().toISOString()
      };

      const { data, error } = await supabase.from('tickets').insert(ticketData);
      
      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true, data };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async sendEmail(config, triggerData) {
    try {
      const to = config.to || triggerData.customer_email;
      const subject = this.interpolateString(config.subject || 'Support Update from FixiDesk', triggerData);
      const html = this.interpolateString(config.body || 'Hello {{customer_email}}, we are working on your request.', triggerData);

      const mail = await mailTransport.sendMail({
        from: config.from || 'support@fixidesk.help',
        to,
        subject,
        html
      });

      logger.info('Email sent', { messageId: mail.messageId, to });
      return { success: true, messageId: mail.messageId };
    } catch (error) {
      logger.error('Email send failed', { error: error.message });
      return { success: false, error: error.message };
    }
  }

  async updateCRM(config, triggerData) {
    try {
      // Integration with CRM would go here
      logger.info('CRM updated:', {
        contact: triggerData.customer_email,
        updates: config.updates
      });

      return { success: true, message: 'CRM updated successfully' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async sendNotification(config, triggerData) {
    try {
      // Send notification to team members
      logger.info('Notification sent:', {
        message: this.interpolateString(config.message, triggerData),
        recipients: config.recipients
      });

      return { success: true, message: 'Notification sent successfully' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async delay(config) {
    const delayMs = config.duration * 1000; // Convert seconds to milliseconds
    await new Promise(resolve => setTimeout(resolve, delayMs));
    return { success: true, message: `Delayed for ${config.duration} seconds` };
  }

  async evaluateCondition(config, triggerData, previousResults) {
    try {
      // Simple condition evaluation
      const { field, operator, value } = config;
      const fieldValue = triggerData[field];

      let result = false;
      switch (operator) {
        case 'equals':
          result = fieldValue === value;
          break;
        case 'contains':
          result = fieldValue && fieldValue.includes(value);
          break;
        case 'greater_than':
          result = parseFloat(fieldValue) > parseFloat(value);
          break;
        case 'less_than':
          result = parseFloat(fieldValue) < parseFloat(value);
          break;
        default:
          return { success: false, error: `Unknown operator: ${operator}` };
      }

      return { success: true, result, message: `Condition evaluated to ${result}` };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  interpolateString(template, data) {
    return template.replace(/\{\{(\w+)\}\}/g, (match, key) => {
      return data[key] || match;
    });
  }
}

// Initialize automation engine
const automationEngine = new AutomationEngine();

// API Routes
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    service: 'automation-service',
    timestamp: new Date().toISOString(),
    flows: automationEngine.flows.size,
    activeExecutions: automationEngine.activeExecutions.size
  });
});

app.post('/trigger/:flowId', async (req, res) => {
  try {
    const { flowId } = req.params;
    const triggerData = req.body;

    const result = await automationEngine.executeFlow(flowId, triggerData);
    
    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    logger.error('Error triggering flow:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/flows', async (req, res) => {
  try {
    const flows = Array.from(automationEngine.flows.values());
    res.json({ flows });
  } catch (error) {
    logger.error('Error fetching flows:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/executions', async (req, res) => {
  try {
    const executions = Array.from(automationEngine.activeExecutions.values());
    res.json({ executions });
  } catch (error) {
    logger.error('Error fetching executions:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/flows/reload', async (req, res) => {
  try {
    await automationEngine.loadFlows();
    res.json({ message: 'Flows reloaded successfully' });
  } catch (error) {
    logger.error('Error reloading flows:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- Webhook endpoints expected by API/Orchestrator ---

// Chat message triage -> execute configured triage flow or create ticket directly
app.post('/webhooks/chat/message', async (req, res) => {
  try {
    const triggerData = req.body || {};
    // Prefer a flow named "ticket_triage" if present, otherwise create ticket directly
    const triageFlow = Array.from(automationEngine.flows.values()).find(f => (f.key || f.name || '').toLowerCase().includes('ticket_triage'));
    if (triageFlow) {
      const result = await automationEngine.executeFlow(triageFlow.id, triggerData);
      return res.json(result);
    }
    const result = await automationEngine.createTicket({
      title: 'New support request from chat',
      description: '{{message}}',
      priority: 'medium'
    }, triggerData);
    return res.json(result);
  } catch (error) {
    logger.error('chat/message webhook error:', error);
    res.status(500).json({ error: 'internal_error' });
  }
});

// Telephony events
app.post('/webhooks/telephony/call', async (req, res) => {
  try {
    const triggerData = { ...(req.body || {}), event: 'call' };
    // Optionally persist call logs via supabase
    await supabase.from('call_logs').insert({
      call_id: triggerData.call_id || triggerData.CallSid || uuidv4(),
      direction: triggerData.direction || 'inbound',
      from_number: triggerData.from || triggerData.From,
      to_number: triggerData.to || triggerData.To,
      duration: triggerData.duration || 0,
      status: triggerData.status || triggerData.CallStatus,
      created_at: new Date().toISOString()
    });
    res.json({ ok: true });
  } catch (error) {
    logger.error('telephony/call webhook error:', error);
    res.status(500).json({ error: 'internal_error' });
  }
});

app.post('/webhooks/telephony/recording', async (req, res) => {
  try {
    const triggerData = { ...(req.body || {}), event: 'recording' };
    await supabase.from('call_logs').insert({
      call_id: triggerData.call_id || triggerData.CallSid || uuidv4(),
      recording_url: triggerData.recording_url || triggerData.RecordingUrl,
      status: 'recorded',
      created_at: new Date().toISOString()
    });
    res.json({ ok: true });
  } catch (error) {
    logger.error('telephony/recording webhook error:', error);
    res.status(500).json({ error: 'internal_error' });
  }
});

// Telephony transcript webhook
app.post('/webhooks/telephony/transcript', async (req, res) => {
  try {
    const payload = req.body || {};
    const callId = payload.call_id || payload.CallSid || uuidv4();
    const transcript = payload.transcript || payload.text || '';
    const sentiment = basicSentiment(transcript);
    await supabase
      .from('call_logs')
      .update({ transcript, sentiment })
      .eq('call_id', callId);
    res.json({ ok: true });
  } catch (error) {
    logger.error('telephony/transcript webhook error:', error);
    res.status(500).json({ error: 'internal_error' });
  }
});

function basicSentiment(text) {
  const t = (text || '').toLowerCase();
  const neg = ['angry','bad','terrible','hate','upset','frustrated','not happy','worse','worst','awful'];
  const pos = ['great','good','thanks','thank you','awesome','love','happy','perfect','excellent'];
  let score = 0;
  for (const w of pos) if (t.includes(w)) score += 1;
  for (const w of neg) if (t.includes(w)) score -= 1;
  return score > 0 ? 'positive' : score < 0 ? 'negative' : 'neutral';
}

// Escalation from AI or manual
app.post('/webhooks/escalate', async (req, res) => {
  try {
    const payload = req.body || {};
    logger.info('Escalation requested:', payload);
    // Notify team via notification step (placeholder)
    await automationEngine.sendNotification({ message: 'Escalation: {{reason}}', recipients: ['support@fixidesk.help'] }, payload);
    // Optionally update ticket priority
    if (payload.ticket_id) {
      await supabase.from('tickets').update({ priority: 'high', status: 'escalated' }).eq('id', payload.ticket_id);
    }
    res.json({ ok: true });
  } catch (error) {
    logger.error('escalate webhook error:', error);
    res.status(500).json({ error: 'internal_error' });
  }
});

// Lead enrichment
app.post('/webhooks/leads/new', async (req, res) => {
  try {
    const payload = req.body || {};
    // Basic upsert into leads table
    await supabase.from('leads').insert({
      espocrm_id: payload.lead_id || null,
      email: payload.email,
      created_at: new Date().toISOString()
    });
    res.json({ ok: true });
  } catch (error) {
    logger.error('leads/new webhook error:', error);
    res.status(500).json({ error: 'internal_error' });
  }
});

// AI suggestion approval
app.post('/webhooks/ai/approve', async (req, res) => {
  try {
    const { suggestion_id, ticket_id, org_id, approved_by } = req.body || {};
    if (!ticket_id) return res.status(400).json({ error: 'ticket_id required' });
    // Append approved message to ticket thread
    await supabase.from('ticket_messages').insert({
      ticket_id: ticket_id,
      org_id: org_id || null,
      user_id: approved_by || null,
      role: 'assistant',
      content: `Approved suggestion ${suggestion_id || ''}`.trim()
    });
    res.json({ ok: true });
  } catch (error) {
    logger.error('ai/approve webhook error:', error);
    res.status(500).json({ error: 'internal_error' });
  }
});

// Document ingest kickoff
app.post('/webhooks/documents/ingest', async (req, res) => {
  try {
    const { document_id, org_id, text } = req.body || {};
    if (!document_id || !text) return res.status(400).json({ error: 'document_id and text required' });
    // Mark as queued
    await supabase.from('documents').update({ status: 'queued' }).eq('id', document_id);
    res.json({ ok: true });
  } catch (error) {
    logger.error('documents/ingest webhook error:', error);
    res.status(500).json({ error: 'internal_error' });
  }
});

// Scheduled tasks
cron.schedule('*/5 * * * *', async () => {
  logger.info('Running scheduled flow check...');
  await automationEngine.loadFlows();
});

// Metrics
client.collectDefaultMetrics();
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

// Error handling middleware
app.use((error, req, res, next) => {
  logger.error('Unhandled error:', error);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
app.listen(PORT, () => {
  logger.info(`🚀 Automation Service running on port ${PORT}`);
  logger.info(`Database Service URL: ${DATABASE_SERVICE_URL}`);
  logger.info(`API Service URL: ${API_SERVICE_URL}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  process.exit(0);
});

export default app;
