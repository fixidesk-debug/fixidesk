// Simple FixiDesk API Server for Development
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const express = require('express');
const cors = require('cors');
const path = require('path');
const axios = require('axios');

const app = express();
const PORT = process.env.API_PORT || 3217;
const AI_ORCHESTRATOR_URL = process.env.AI_ORCHESTRATOR_URL || 'http://localhost:8888';

// Basic middleware
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:5173', 'http://localhost:8080'],
  credentials: true
}));
app.use(express.json());

// Simple auth middleware
const simpleAuth = (req, res, next) => {
  req.user = {
    id: 'demo-user-id',
    email: 'demo@fixidesk.com',
    org_id: 'demo-org-id'
  };
  next();
};

// Health endpoints
app.get('/health', (req, res) => {
  res.json({ ok: true, service: 'fixidesk-api-simple', time: new Date().toISOString() });
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'fixidesk-api', time: new Date().toISOString() });
});

// Mock tickets API
const mockTickets = [
  {
    id: '1',
    title: 'Login Issue',
    description: 'User cannot log into the system',
    status: 'open',
    priority: 'high',
    created_at: new Date().toISOString(),
    customer_email: 'user@example.com'
  },
  {
    id: '2', 
    title: 'Feature Request',
    description: 'Add dark mode support',
    status: 'in_progress',
    priority: 'medium',
    created_at: new Date().toISOString(),
    customer_email: 'feature@example.com'
  }
];

app.get('/api/tickets', simpleAuth, (req, res) => {
  res.json({ tickets: mockTickets, total: mockTickets.length });
});

app.get('/api/tickets/:id', simpleAuth, (req, res) => {
  const ticket = mockTickets.find(t => t.id === req.params.id);
  if (!ticket) {
    return res.status(404).json({ error: 'Ticket not found' });
  }
  res.json(ticket);
});

app.post('/api/tickets', simpleAuth, (req, res) => {
  const newTicket = {
    id: String(mockTickets.length + 1),
    ...req.body,
    created_at: new Date().toISOString(),
    status: 'open'
  };
  mockTickets.push(newTicket);
  res.status(201).json(newTicket);
});

// AI endpoints
app.post('/api/ai/ask', simpleAuth, async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) return res.status(400).json({ error: 'prompt required' });
    
    const response = await axios.post(`${AI_ORCHESTRATOR_URL}/suggest-reply`, {
      message: prompt
    });
    
    res.json({ reply: response.data.reply });
  } catch (error) {
    res.json({ 
      reply: 'I apologize, but I\'m experiencing technical difficulties. Please try again later or contact support.' 
    });
  }
});

// Analytics mock data
app.get('/api/analytics/overview', simpleAuth, (req, res) => {
  res.json({
    tickets_total: mockTickets.length,
    calls_total: 45,
    ai_usage_today: 23,
    crm_leads_total: 156
  });
});

// Settings endpoints
app.get('/api/settings/profile', simpleAuth, (req, res) => {
  res.json({
    id: req.user.id,
    first_name: 'Demo',
    last_name: 'User',
    email: req.user.email
  });
});

app.patch('/api/settings/profile', simpleAuth, (req, res) => {
  res.json({ ok: true });
});

app.get('/api/settings/company', simpleAuth, (req, res) => {
  res.json({
    name: 'FixiDesk Demo Company',
    domain: 'localhost',
    logo: null
  });
});

app.get('/api/settings/integrations', simpleAuth, (req, res) => {
  res.json({
    chatwoot: true,
    espocrm: true,
    mautic: true,
    activepieces: true,
    supabase: true,
  });
});

// Dashboard endpoints
app.get('/api/dashboard/recent-activity', simpleAuth, (req, res) => {
  res.json({
    activities: [
      {
        id: '1',
        type: 'ticket_created',
        description: 'New ticket: Login Issue',
        created_at: new Date().toISOString()
      },
      {
        id: '2', 
        type: 'call_completed',
        description: 'Call completed with customer',
        created_at: new Date().toISOString()
      }
    ]
  });
});

app.get('/api/dashboard/team-members', simpleAuth, (req, res) => {
  res.json({
    members: [
      {
        id: '1',
        first_name: 'John',
        last_name: 'Doe',
        last_login: new Date().toISOString(),
        is_active: true
      }
    ]
  });
});

// Marketing mock endpoints
app.get('/api/marketing', simpleAuth, (req, res) => {
  const endpoint = req.query.endpoint || 'contacts';
  
  if (endpoint === 'contacts') {
    res.json({
      contacts: {
        1: { 
          id: 1, 
          firstname: 'John', 
          lastname: 'Doe', 
          email: 'john.doe@example.com',
          company: 'Tech Corp',
          points: 150
        }
      },
      total: 1,
      fallback: true
    });
  } else if (endpoint === 'campaigns') {
    res.json({
      campaigns: {
        100: {
          id: 100,
          name: 'Welcome Series',
          status: 'active',
          subscribers: 1200,
          open_rate: 42
        }
      },
      fallback: true
    });
  } else {
    res.status(400).json({ error: 'unsupported endpoint' });
  }
});

// Serve static files (for SPA routing)
app.use(express.static('dist'));

// SPA catch-all
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found' });
  }
  res.sendFile(path.join(process.cwd(), 'dist', 'index.html'));
});

// Error handling
app.use((error, req, res, next) => {
  console.error('API Error:', error);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 FixiDesk API Server running on port ${PORT}`);
  console.log(`🤖 AI Orchestrator URL: ${AI_ORCHESTRATOR_URL}`);
  console.log(`🌐 CORS enabled for development`);
});

module.exports = app;