const express = require('express');
// Note: Socket.IO-based WebSocket server is provided by services/WebSocketServer
const Redis = require('ioredis');
const axios = require('axios');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const OpenAI = require('openai');
const helmet = require('helmet');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const cron = require('node-cron');
const { createServer } = require('http');
const twilio = require('twilio');
const expressWs = require('express-ws');
const { supabase } = require('./lib/database');

// Import services
const { GeminiAIOrchestrator } = require('./services/GeminiAIOrchestrator');
const { AdvancedAutomationService } = require('./services/AdvancedAutomationService');
const { AnalyticsService } = require('./services/AnalyticsService');
const { VoiceService } = require('./services/VoiceService');
const { CallHandlingService } = require('./services/CallHandlingService');
const { CustomerDataService } = require('./services/CustomerDataService');
const { MultiTenantService } = require('./services/MultiTenantService');
const { RAGService } = require('./services/RAGService');
const { IntentPolicyEngine } = require('./services/IntentPolicyEngine');
const UnifiedAIOrchestrator = require('./services/UnifiedAIOrchestrator');
const CustomerJourneyManager = require('./services/CustomerJourneyManager');
const CrossServiceIntegration = require('./services/CrossServiceIntegration');
const AIWorkflowEngine = require('./services/AIWorkflowEngine');
const UnifiedAIConnector = require('./services/UnifiedAIConnector');

// Import routes conditionally
let callRoutes = null;
const unifiedRoutes = require('./routes/unifiedRoutes');

// Only load call routes if Twilio credentials are available
const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
if (accountSid && authToken && accountSid.startsWith('AC') && authToken.length > 10) {
  try {
    callRoutes = require('./routes/callRoutes');
  } catch (error) {
    console.warn('Failed to load call routes:', error.message);
  }
} else {
  console.warn('Twilio credentials not configured - voice calling routes disabled');
}
const CustomWebSocketServer = require('./services/WebSocketServer');

const app = express();
expressWs(app);
const server = createServer(app);

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
// Correlation/trace passthrough
app.use((req, _res, next) => {
  req.correlationId = req.headers['x-correlation-id'] || uuidv4();
  next();
});

// Metrics
const client = require('prom-client');
client.collectDefaultMetrics();
app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', client.register.contentType);
  res.end(await client.register.metrics());
});

// Redis for real-time coordination
const PORT = process.env.PORT || 8787;
const WS_PORT = process.env.WS_PORT || 8085;
const REDIS_URL = process.env.REDIS_URL || 'redis://redis:6379';
const DATABASE_SERVICE_URL = process.env.DATABASE_SERVICE_URL || 'http://database-service:5432';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';

// Service URLs
const CHATWOOT_URL = process.env.CHAT_SERVICE_URL || 'http://chat-service:3000';
const ESPOCRM_URL = process.env.CRM_SERVICE_URL || 'http://crm-service:8083';
const MAUTIC_URL = process.env.MARKETING_SERVICE_URL || 'http://marketing-service:8084';
const AUTOMATION_SERVICE_URL = process.env.AUTOMATION_SERVICE_URL || 'http://automation-service:3001';

// Twilio Configuration
const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID || 'placeholder_account_sid';
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN || 'placeholder_auth_token';
const TWILIO_PHONE_NUMBER = process.env.TWILIO_PHONE_NUMBER || '+1234567890';
const TWILIO_WEBHOOK_URL = process.env.TWILIO_WEBHOOK_URL || 'https://www.fixidesk.help/api/twilio/webhook';

// WebSocket server will be initialized in services

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Redis for real-time coordination
const redis = new Redis(REDIS_URL, {
  retryStrategy: (times) => Math.min(times * 50, 2000)
});

// Initialize services
console.log('✅ AI Orchestrator services initialized');

// AI Models
let gemini, openai;
if (GEMINI_API_KEY) {
  const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
  gemini = genAI.getGenerativeModel({ model: 'gemini-pro' });
}

if (OPENAI_API_KEY) {
  openai = new OpenAI({ apiKey: OPENAI_API_KEY });
}

function chooseModel(task = 'chat') {
  const route = (process.env.AI_MODEL_ROUTE || 'gemini,openai').split(',');
  for (const name of route) {
    const n = name.trim().toLowerCase();
    if (n === 'gemini' && gemini) return { provider: 'gemini' };
    if (n === 'openai' && openai) return { provider: 'openai' };
  }
  return { provider: gemini ? 'gemini' : openai ? 'openai' : 'none' };
}

// Twilio Client
let twilioClient;
if (TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN && TWILIO_ACCOUNT_SID !== 'placeholder_account_sid' && TWILIO_ACCOUNT_SID.startsWith('AC')) {
  try {
    twilioClient = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);
    console.log('Twilio client initialized successfully');
  } catch (error) {
    console.error('Failed to initialize Twilio client:', error.message);
  }
} else {
  console.log('Twilio not configured - using placeholder mode');
}

const orchestrator = new UnifiedAIOrchestrator();
const customerJourneyManager = new CustomerJourneyManager();
const crossServiceIntegration = new CrossServiceIntegration();
const aiWorkflowEngine = new AIWorkflowEngine();
const unifiedAIConnector = new UnifiedAIConnector();
const wsServer = new CustomWebSocketServer(WS_PORT);
const ragService = new RAGService();
const intentPolicy = new IntentPolicyEngine();
// Workers
let startWorkers;
try {
  ({ startWorkers } = require('./workers')); // will start background workers if present
} catch {}

// Initialize all services
async function initializeServices() {
  try {
    console.log('Initializing AI Orchestrator services...');
    
    await orchestrator.initialize();
    console.log('✅ AI Orchestrator initialized');
    
    // Customer Journey Manager is ready (no initialization required)
    console.log('✅ Customer Journey Manager ready');
    
    // Cross Service Integration is ready (no initialization required)
    console.log('✅ Cross Service Integration ready');
    await aiWorkflowEngine.initialize();
    await unifiedAIConnector.initialize();
    console.log('✅ Unified AI Connector initialized');
    await wsServer.initialize();
    
    console.log('All services initialized successfully');
  } catch (error) {
    console.error('Failed to initialize services:', error);
    process.exit(1);
  }
}

// AI Orchestrator Core Class
class AIOrchestrator {
  constructor() {
    this.activeConversations = new Map();
    this.escalationThreshold = 2; // Max AI attempts before human escalation
    this.setupEventHandlers();
  }

  setupEventHandlers() {
    // Listen for customer interactions across channels
    redis.subscribe('customer:chat', 'customer:email', 'customer:voice', 'ticket:created', 'ticket:updated');
    
    redis.on('message', async (channel, message) => {
      try {
        const data = JSON.parse(message);
        await this.handleCustomerInteraction(channel, data);
      } catch (error) {
        console.error('Error processing message:', error);
      }
    });
  }

  async handleCustomerInteraction(channel, data) {
    const { customerId, conversationId, message, metadata = {} } = data;
    const sessionKey = `session:${customerId}:${conversationId}`;
    
    // Get or create conversation context
    let context = this.activeConversations.get(sessionKey) || {
      customerId,
      conversationId,
      channel: channel.split(':')[1],
      attempts: 0,
      history: [],
      resolved: false,
      escalated: false,
      crmData: null,
      ticketId: null
    };

    // Add message to history
    context.history.push({
      timestamp: new Date().toISOString(),
      type: 'customer',
      content: message,
      metadata
    });

    // Load customer CRM data if not cached
    if (!context.crmData) {
      context.crmData = await this.loadCustomerData(customerId);
    }

    // Process with AI
    const aiResponse = await this.generateAIResponse(context);
    // Intent detection and policy
    const intent = intentPolicy.detectIntent(message);
    const actionPolicy = intentPolicy.actionForIntent(intent);
    context.intent = intent;
    
    if (aiResponse.shouldEscalate || actionPolicy === 'escalate' || context.attempts >= this.escalationThreshold) {
      await this.escalateToHuman(context);
    } else {
      await this.sendAIResponse(context, { ...aiResponse, intent, policy: actionPolicy });
      
      // Execute any required actions
      if (actionPolicy === 'auto' && aiResponse.actions?.length > 0) {
        await this.executeActions(context, aiResponse.actions);
      }
    }

    // Update conversation context
    this.activeConversations.set(sessionKey, context);
    
    // Cache in Redis for 24 hours
    await redis.setex(`context:${sessionKey}`, 86400, JSON.stringify(context));
  }

  async generateAIResponse(context) {
    const { history, crmData, channel, attempts } = context;
    const lastMessage = history[history.length - 1];
    
    // Build RAG context
    let rag = { context: '', sources: [] };
    try {
      if (context.orgId) {
        rag = await ragService.buildContext(context.orgId, lastMessage.content, 5);
      }
    } catch {}
    const prompt = this.buildPrompt(lastMessage.content, history, crmData, channel, rag.context);
    
    let aiResponse;
    try {
      const { provider } = chooseModel('chat');
      if (provider === 'gemini') {
        const result = await gemini.generateContent(prompt);
        aiResponse = result.response.text();
      } else if (provider === 'openai') {
        const completion = await openai.chat.completions.create({
          model: 'gpt-3.5-turbo',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.7,
          max_tokens: 500
        });
        aiResponse = completion.choices[0].message.content;
      } else {
        aiResponse = 'I understand your concern. Let me connect you with a human agent who can better assist you.';
      }

      // Parse AI response for actions
      const parsed = this.parseAIResponse(aiResponse);
      
      return {
        message: parsed.message,
        actions: parsed.actions,
        shouldEscalate: parsed.shouldEscalate || attempts >= this.escalationThreshold,
        confidence: parsed.confidence || 0.8,
        sources: rag.sources || []
      };
      
    } catch (error) {
      console.error('AI generation error:', error);
      return {
        message: 'I apologize for the technical difficulty. Let me connect you with a human agent.',
        actions: [],
        shouldEscalate: true,
        confidence: 0
      };
    }
  }

  buildPrompt(message, history, crmData, channel, knowledgeContext = '') {
    const customerName = crmData?.name || 'Customer';
    const previousIssues = crmData?.tickets?.slice(-3) || [];
    
    return `You are FixiDesk AI, an empathetic customer support agent. 

Customer: ${customerName}
Channel: ${channel}
Previous Issues: ${previousIssues.map(t => t.subject).join(', ') || 'None'}

Knowledge Context (trusted snippets):
${knowledgeContext}

Current Message: "${message}"

Recent Conversation:
${history.slice(-5).map(h => `${h.type}: ${h.content}`).join('\n')}

Respond with JSON format:
{
  "message": "Your empathetic response here",
  "actions": [
    {"type": "create_ticket", "data": {"subject": "...", "priority": "medium"}},
    {"type": "update_crm", "data": {"field": "last_contact", "value": "..."}},
    {"type": "trigger_automation", "data": {"flow": "password_reset", "params": {...}}}
  ],
  "shouldEscalate": false,
  "confidence": 0.9
}

Guidelines:
- Be empathetic and professional
- Resolve issues autonomously when possible
- Create tickets for complex issues
- Update CRM with interaction data
- Trigger automations for common requests (refunds, password resets, etc.)
- Escalate if unsure or after 2 failed attempts`;
  }

  parseAIResponse(response) {
    try {
      // Try to parse as JSON first
      const parsed = JSON.parse(response);
      return parsed;
    } catch {
      // Fallback to text response
      return {
        message: response,
        actions: [],
        shouldEscalate: false,
        confidence: 0.6
      };
    }
  }

  async loadCustomerData(customerId) {
    try {
      // Load from EspoCRM
      const crmResponse = await axios.get(`${ESPOCRM_URL}/api/v1/Contact/${customerId}`, {
        headers: { 'Authorization': 'Bearer ' + process.env.ESPOCRM_API_KEY }
      });
      
      // Load recent tickets
      const ticketsResponse = await axios.get(`${SUPABASE_URL}/rest/v1/tickets?customer_id=eq.${customerId}&order=created_at.desc&limit=5`, {
        headers: { 
          'apikey': SUPABASE_SERVICE_ROLE_KEY,
          'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
        }
      });

      return {
        ...crmResponse.data,
        tickets: ticketsResponse.data || []
      };
    } catch (error) {
      console.error('Error loading customer data:', error);
      return { id: customerId, name: 'Customer', tickets: [] };
    }
  }

  async sendAIResponse(context, aiResponse) {
    const { channel, conversationId, customerId } = context;
    
    // Add AI response to history
    context.history.push({
      timestamp: new Date().toISOString(),
      type: 'ai',
      content: aiResponse.message,
      confidence: aiResponse.confidence,
      sources: aiResponse.sources || [],
      intent: aiResponse.intent || context.intent || 'general',
      policy: aiResponse.policy || undefined
    });

    // Send via appropriate channel
    switch (channel) {
      case 'chat':
        await this.sendChatMessage(conversationId, aiResponse.message);
        break;
      case 'email':
        await this.sendEmailResponse(customerId, aiResponse.message);
        break;
      case 'voice':
        await this.sendVoiceResponse(conversationId, aiResponse.message);
        break;
    }

    // Broadcast to connected clients
    // naive sentiment tagging for UI
    const s = this.estimateSentiment(aiResponse.message);
    this.broadcastUpdate({
      type: 'ai_response',
      conversationId,
      customerId,
      message: aiResponse.message,
      channel,
      confidence: aiResponse.confidence,
      sources: aiResponse.sources || [],
      intent: aiResponse.intent || context.intent || 'general',
      policy: aiResponse.policy || undefined,
      sentiment: s
    });
  }

  estimateSentiment(text) {
    const t = (text || '').toLowerCase();
    if (/(thank|great|glad|happy|perfect|excellent)/.test(t)) return 'positive';
    if (/(angry|frustrated|upset|mad|bad|terrible|awful)/.test(t)) return 'negative';
    return 'neutral';
  }

  async executeActions(context, actions) {
    for (const action of actions) {
      try {
        switch (action.type) {
          case 'create_ticket':
            await this.createTicket(context.customerId, action.data);
            break;
          case 'update_crm':
            await this.updateCRM(context.customerId, action.data);
            break;
          case 'trigger_automation':
            await this.triggerAutomation(action.data);
            break;
          case 'escalate_to_human':
            await this.escalateToHuman(context, action.data);
            break;
          case 'enrich_lead':
            await this.enrichLead(context.customerId, action.data);
            break;
          case 'send_campaign':
            await this.triggerCampaign(context.customerId, action.data);
            break;
        }
      } catch (error) {
        console.error(`Error executing action ${action.type}:`, error);
      }
    }
  }

  async createTicket(context, ticketData) {
    try {
      const ticket = {
        id: uuidv4(),
        customer_id: context.customerId,
        subject: ticketData.subject,
        description: context.history.map(h => `${h.type}: ${h.content}`).join('\n'),
        priority: ticketData.priority || 'medium',
        status: 'open',
        channel: context.channel,
        created_at: new Date().toISOString(),
        ai_handled: true
      };

      const response = await axios.post(`${SUPABASE_URL}/rest/v1/tickets`, ticket, {
        headers: {
          'apikey': SUPABASE_SERVICE_ROLE_KEY,
          'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          'Content-Type': 'application/json'
        }
      });

      context.ticketId = ticket.id;
      console.log('Ticket created:', ticket.id);
      
      return response.data;
    } catch (error) {
      console.error('Error creating ticket:', error);
    }
  }

  async updateCRM(customerId, updateData) {
    try {
      await axios.patch(`${ESPOCRM_URL}/api/v1/Contact/${customerId}`, updateData, {
        headers: { 'Authorization': 'Bearer ' + process.env.ESPOCRM_API_KEY }
      });
      console.log('CRM updated for customer:', customerId);
    } catch (error) {
      console.error('Error updating CRM:', error);
    }
  }

  async triggerAutomation(automationData) {
    try {
      // Use our custom automation service instead of ActivePieces
      const endpoint = this.getAutomationEndpoint(automationData.flow);
      if (endpoint) {
        await axios.post(`${AUTOMATION_SERVICE_URL}${endpoint}`, automationData.params || {});
        console.log('Automation triggered:', automationData.flow);
      }
    } catch (error) {
      console.error('Error triggering automation:', error);
    }
  }

  getAutomationEndpoint(flowName) {
    const endpoints = {
      'ticket_triage': '/webhooks/chat/message',
      'ai_suggestion': '/webhooks/ai/suggest',
      'missed_call': '/webhooks/telephony/call',
      'call_recording': '/webhooks/telephony/recording',
      'lead_enrichment': '/webhooks/leads/new',
      'escalation': '/webhooks/escalate',
      'agent_approval': '/webhooks/ai/approve',
      'document_ingest': '/webhooks/documents/ingest',
      'campaign_sync': '/webhooks/mautic/event'
    };
    return endpoints[flowName] || null;
  }

  async escalateToHuman(context, escalationData) {
    try {
      // Trigger escalation automation
      await axios.post(`${AUTOMATION_SERVICE_URL}/webhooks/escalate`, {
        ticket_id: context.ticketId,
        org_id: context.orgId,
        reason: escalationData?.reason || 'ai_escalation',
        customer_id: context.customerId,
        channel: context.channel,
        conversation_history: context.history
      });
      
      context.escalated = true;
      console.log('Escalated to human for ticket:', context.ticketId);
    } catch (error) {
      console.error('Error escalating to human:', error);
    }
  }

  async enrichLead(customerId, enrichmentData) {
    try {
      await axios.post(`${AUTOMATION_SERVICE_URL}/webhooks/leads/new`, {
        lead_id: customerId,
        email: enrichmentData.email,
        org_id: enrichmentData.org_id
      });
      console.log('Lead enrichment triggered for:', customerId);
    } catch (error) {
      console.error('Error triggering lead enrichment:', error);
    }
  }

  async triggerCampaign(customerId, campaignData) {
    try {
      await axios.post(`${MAUTIC_URL}/api/campaigns/${campaignData.campaignId}/contact/${customerId}/add`, {}, {
        headers: { 'Authorization': 'Bearer ' + process.env.MAUTIC_API_KEY }
      });
      console.log('Campaign triggered for customer:', customerId);
    } catch (error) {
      console.error('Error triggering campaign:', error);
    }
  }

  async escalateToHuman(context) {
    context.escalated = true;
    context.attempts = this.escalationThreshold;

    // Create escalation ticket
    await this.createTicket(context, {
      subject: `Escalated: ${context.channel} conversation`,
      priority: 'high'
    });

    // Notify human agents
    await redis.publish('agent:escalation', JSON.stringify({
      conversationId: context.conversationId,
      customerId: context.customerId,
      channel: context.channel,
      history: context.history,
      ticketId: context.ticketId
    }));

    // Send escalation message
    const escalationMessage = "I'm connecting you with one of our human agents who can provide more specialized assistance. They'll be with you shortly.";
    
    await this.sendAIResponse(context, {
      message: escalationMessage,
      actions: [],
      shouldEscalate: false,
      confidence: 1.0
    });

    console.log('Conversation escalated:', context.conversationId);
  }

  async sendChatMessage(conversationId, message) {
    try {
      await axios.post(`${CHATWOOT_URL}/api/v1/accounts/1/conversations/${conversationId}/messages`, {
        content: message,
        message_type: 'outgoing'
      }, {
        headers: { 'api_access_token': process.env.CHATWOOT_API_KEY }
      });
    } catch (error) {
      console.error('Error sending chat message:', error);
    }
  }

  async sendEmailResponse(customerId, message) {
    // Implementation for email response via Mautic
    try {
      await axios.post(`${MAUTIC_URL}/api/emails/send`, {
        contact: customerId,
        subject: 'Re: Your Support Request',
        body: message
      }, {
        headers: { 'Authorization': 'Bearer ' + process.env.MAUTIC_API_KEY }
      });
    } catch (error) {
      console.error('Error sending email:', error);
    }
  }

  async sendVoiceResponse(conversationId, message) {
    // Implementation for voice response (TTS)
    // Broadcast via Socket.IO server
    wsServer.broadcastUpdate('voice', { conversationId, message, tts: true });
  }

  broadcastUpdate(data) {
    const type = data.type || 'ai_response';
    wsServer.broadcastUpdate(type, data);
  }
}

// Initialize Multi-Tenant Service and AI Orchestrator
const multiTenantService = new MultiTenantService();
const aiOrchestrator = new AIOrchestrator();

// Add routes
if (callRoutes) {
  app.use('/', callRoutes);
}
app.use('/api/unified', unifiedRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    services: {
      redis: redis.status === 'ready',
      gemini: !!GEMINI_API_KEY,
      openai: !!OPENAI_API_KEY,
      twilio: !!TWILIO_ACCOUNT_SID && TWILIO_ACCOUNT_SID !== 'placeholder_account_sid'
    }
  });
});

// Multi-tenant AI interaction endpoint
app.post('/ai/interact', async (req, res) => {
  try {
    const { tenantId, type, data } = req.body;
    
    if (!tenantId) {
      return res.status(400).json({ error: 'Tenant ID is required' });
    }

    const response = await multiTenantService.processMultiTenantRequest({
      tenantId,
      type,
      data
    });

    res.json(response);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Manual AI interaction endpoint
app.post('/ai/chat', async (req, res) => {
  try {
    const { customerId, message, conversationId = uuidv4() } = req.body;
    
    // Publish to Redis for processing
    await redis.publish('customer:chat', JSON.stringify({
      customerId,
      conversationId,
      message,
      metadata: { source: 'api' }
    }));

    res.json({ 
      success: true, 
      conversationId,
      message: 'Processing your request...' 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Twilio Voice Endpoints
app.post('/twilio/webhook', express.urlencoded({ extended: false }), async (req, res) => {
  try {
    const { From, CallSid, CallStatus } = req.body;
    
    if (CallStatus === 'ringing') {
      // Incoming call - answer with AI
      const twiml = new twilio.twiml.VoiceResponse();
      twiml.say({
        voice: 'alice',
        language: 'en-US'
      }, 'Hello! Thank you for calling FixiDesk. I am your AI assistant. How can I help you today?');
      
      twiml.gather({
        input: 'speech',
        timeout: 10,
        speechTimeout: 'auto',
        action: '/twilio/process-speech'
      });
      
      res.type('text/xml');
      res.send(twiml.toString());
      
      // Log call in system
      await redis.publish('customer:voice', JSON.stringify({
        customerId: From,
        conversationId: CallSid,
        message: 'Call started',
        metadata: { callStatus: CallStatus, source: 'twilio' }
      }));
    }
  } catch (error) {
    console.error('Twilio webhook error:', error);
    res.status(500).send('Error processing call');
  }
});

app.post('/twilio/process-speech', express.urlencoded({ extended: false }), async (req, res) => {
  try {
    const { SpeechResult, From, CallSid } = req.body;
    
    if (SpeechResult) {
      // Process speech with AI
      await redis.publish('customer:voice', JSON.stringify({
        customerId: From,
        conversationId: CallSid,
        message: SpeechResult,
        metadata: { source: 'twilio_speech' }
      }));
      
      // For now, provide a placeholder response
      const twiml = new twilio.twiml.VoiceResponse();
      twiml.say({
        voice: 'alice',
        language: 'en-US'
      }, 'I understand your request. Let me help you with that. Our team will follow up with you shortly. Thank you for calling FixiDesk!');
      
      twiml.hangup();
      
      res.type('text/xml');
      res.send(twiml.toString());
    } else {
      // No speech detected
      const twiml = new twilio.twiml.VoiceResponse();
      twiml.say('I did not hear anything. Please call back if you need assistance. Goodbye!');
      twiml.hangup();
      
      res.type('text/xml');
      res.send(twiml.toString());
    }
  } catch (error) {
    console.error('Speech processing error:', error);
    res.status(500).send('Error processing speech');
  }
});

// Make outbound call
app.post('/twilio/call', async (req, res) => {
  try {
    const { to, message } = req.body;
    
    if (!twilioClient) {
      return res.status(400).json({ 
        error: 'Twilio not configured. Please set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN' 
      });
    }
    
    const call = await twilioClient.calls.create({
      twiml: `<Response><Say voice="alice">${message || 'Hello from FixiDesk! This is a test call.'}</Say></Response>`,
      to: to,
      from: TWILIO_PHONE_NUMBER
    });
    
    res.json({ 
      success: true, 
      callSid: call.sid,
      status: call.status 
    });
  } catch (error) {
    console.error('Outbound call error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Tenant analytics endpoint
app.get('/analytics/:tenantId', async (req, res) => {
  try {
    const { tenantId } = req.params;
    const { timeRange = '30d' } = req.query;
    
    const analytics = await multiTenantService.getTenantAnalytics(tenantId, timeRange);
    res.json(analytics);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// System analytics endpoint
app.get('/analytics', async (req, res) => {
  try {
    const systemStatus = multiTenantService.getSystemStatus();
    const stats = {
      ...systemStatus,
      activeConversations: aiOrchestrator.activeConversations.size,
      totalProcessed: await redis.get('ai:total_processed') || 0,
      escalationRate: await redis.get('ai:escalation_rate') || 0,
      avgResponseTime: await redis.get('ai:avg_response_time') || 0,
      satisfactionScore: await redis.get('ai:satisfaction_score') || 0,
      twilioConfigured: !!twilioClient
    };
    
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// WebSocket connections are handled within CustomWebSocketServer

// Periodic cleanup and analytics
cron.schedule('*/5 * * * *', async () => {
  // Clean up old conversations
  const cutoff = Date.now() - (24 * 60 * 60 * 1000); // 24 hours
  
  for (const [key, context] of aiOrchestrator.activeConversations) {
    const lastActivity = new Date(context.history[context.history.length - 1]?.timestamp || 0);
    if (lastActivity.getTime() < cutoff) {
      aiOrchestrator.activeConversations.delete(key);
    }
  }
  
  console.log(`Cleaned up old conversations. Active: ${aiOrchestrator.activeConversations.size}`);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('Shutting down AI Orchestrator...');
  await redis.quit();
  server.close();
  process.exit(0);
});

server.listen(PORT, () => {
  console.log(`AI Orchestrator running on port ${PORT}`);
  console.log(`WebSocket server ready for real-time connections`);
});

// Initialize dependent services (including WebSocket server)
initializeServices().catch((e) => {
  console.error('Service initialization error:', e);
});

// Start background workers
if (typeof startWorkers === 'function') {
  startWorkers();
}

module.exports = aiOrchestrator;
