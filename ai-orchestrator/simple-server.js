const express = require('express');
const cors = require('cors');
const { createServer } = require('http');
const { Server } = require('socket.io');

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 8787;
const WS_PORT = process.env.WS_PORT || 8085;

app.use(cors());
app.use(express.json());

// Mock analytics data
const mockAnalyticsData = {
  system: {
    activeConversations: 127,
    totalProcessed: 2847,
    escalationRate: 0.12,
    avgResponseTime: 1.8,
    satisfactionScore: 4.6,
    uptime: 99.8
  },
  crm: {
    totalCustomers: 2847,
    activeLeads: 156,
    monthlyRevenue: 89500,
    conversionRate: 12.4,
    customerGrowth: 12,
    leadGrowth: 8,
    revenueGrowth: 15,
    conversionGrowth: 2.1
  },
  performance: {
    activeUsers: 127,
    ongoingChats: 23,
    pendingTickets: 8,
    uptime: 99.8,
    avgDealSize: 5200,
    salesCycle: 28,
    winRate: 24.5
  },
  pipeline: {
    total: 347000,
    stages: [
      { name: 'Prospect', count: 45, value: 125000 },
      { name: 'Qualified', count: 28, value: 98000 },
      { name: 'Proposal', count: 15, value: 67000 },
      { name: 'Negotiation', count: 8, value: 34000 },
      { name: 'Closed Won', count: 5, value: 23000 }
    ]
  }
};

// Analytics endpoints
app.get('/analytics', (req, res) => {
  res.json({
    success: true,
    data: mockAnalyticsData.system,
    timestamp: new Date().toISOString()
  });
});

app.get('/analytics/:tenantId', (req, res) => {
  const { tenantId } = req.params;
  res.json({
    success: true,
    data: {
      ...mockAnalyticsData.system,
      tenantId,
      customMetrics: {
        totalTickets: 234,
        resolvedTickets: 198,
        avgResolutionTime: '2h 15m'
      }
    },
    timestamp: new Date().toISOString()
  });
});

app.get('/api/unified/ai-performance/:tenantId', (req, res) => {
  const { tenantId } = req.params;
  res.json({
    success: true,
    data: {
      totalInteractions: 1247,
      resolutionRate: 87.3,
      avgConfidence: 0.92,
      avgResponseTime: 1.8,
      escalationRate: 0.12,
      satisfactionScore: 4.6,
      tenantId
    },
    timestamp: new Date().toISOString()
  });
});

app.get('/api/unified/crm-analytics/:tenantId', (req, res) => {
  const { tenantId } = req.params;
  res.json({
    success: true,
    data: mockAnalyticsData.crm,
    timestamp: new Date().toISOString()
  });
});

app.get('/api/unified/marketing-analytics/:tenantId', (req, res) => {
  const { tenantId } = req.params;
  res.json({
    success: true,
    data: {
      campaigns: { total: 12, active: 3, completed: 9 },
      contacts: { total: 5420, engaged: 3240, unsubscribed: 180 },
      performance: { openRate: 24.5, clickRate: 3.8, conversionRate: 1.2 },
      tenantId
    },
    timestamp: new Date().toISOString()
  });
});

app.get('/api/unified/realtime-metrics/:tenantId', (req, res) => {
  const { tenantId } = req.params;
  res.json({
    success: true,
    data: mockAnalyticsData.performance,
    timestamp: new Date().toISOString()
  });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// WebSocket connections for real-time updates
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  
  socket.on('subscribe', (data) => {
    const { channels, tenantId } = data;
    console.log(`Client ${socket.id} subscribed to channels:`, channels, 'for tenant:', tenantId);
    
    // Join tenant-specific rooms
    if (tenantId) {
      socket.join(`tenant_${tenantId}`);
    }
    
    // Join channel-specific rooms
    channels.forEach(channel => {
      socket.join(channel);
    });
  });
  
  socket.on('request_update', (data) => {
    const { type, tenantId } = data;
    console.log(`Update requested for type: ${type}, tenant: ${tenantId}`);
    
    // Send immediate update
    socket.emit('analytics_update', {
      type,
      data: mockAnalyticsData[type] || mockAnalyticsData.system,
      timestamp: Date.now()
    });
  });
  
  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Periodic analytics updates via WebSocket
setInterval(() => {
  // Simulate real-time data changes
  const updatedData = {
    ...mockAnalyticsData.system,
    activeConversations: mockAnalyticsData.system.activeConversations + Math.floor(Math.random() * 10 - 5),
    totalProcessed: mockAnalyticsData.system.totalProcessed + Math.floor(Math.random() * 5)
  };
  
  // Broadcast to all connected clients
  io.emit('analytics_update', {
    type: 'metrics',
    data: updatedData,
    timestamp: Date.now()
  });
  
  // Broadcast CRM updates
  io.emit('analytics_update', {
    type: 'crm',
    data: {
      customers: { current: mockAnalyticsData.crm.totalCustomers, change: mockAnalyticsData.crm.customerGrowth },
      revenue: { current: mockAnalyticsData.crm.monthlyRevenue, change: mockAnalyticsData.crm.revenueGrowth },
      leads: { current: mockAnalyticsData.crm.activeLeads, change: mockAnalyticsData.crm.leadGrowth }
    },
    timestamp: Date.now()
  });
}, 30000); // Every 30 seconds

// Start the server
server.listen(PORT, () => {
  console.log(`AI Orchestrator (Simple) running on port ${PORT}`);
  console.log(`WebSocket server ready on port ${PORT}`);
  console.log('Available endpoints:');
  console.log(`  GET /analytics - System analytics`);
  console.log(`  GET /analytics/:tenantId - Tenant analytics`);
  console.log(`  GET /api/unified/ai-performance/:tenantId - AI performance metrics`);
  console.log(`  GET /api/unified/crm-analytics/:tenantId - CRM analytics`);
  console.log(`  GET /api/unified/marketing-analytics/:tenantId - Marketing analytics`);
  console.log(`  GET /api/unified/realtime-metrics/:tenantId - Real-time metrics`);
});

module.exports = { app, server, io };
