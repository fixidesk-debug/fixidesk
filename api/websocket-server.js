const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');

const app = express();
const server = http.createServer(app);

// Configure CORS for Socket.IO
const io = socketIo(server, {
  cors: {
    origin: ["http://localhost:8080", "http://localhost:8081", "http://172.22.224.1:8080"],
    methods: ["GET", "POST"],
    credentials: true
  },
  transports: ['websocket', 'polling']
});

app.use(cors());
app.use(express.json());

// Store active connections and subscriptions
const connections = new Map();
const subscriptions = new Map();

// Mock data generators for real-time updates
const generateMockServiceData = () => ({
  chatwoot: {
    status: 'healthy',
    activeChats: Math.floor(Math.random() * 50) + 10,
    totalAgents: Math.floor(Math.random() * 20) + 5,
    responseTime: Math.floor(Math.random() * 300) + 30,
    lastUpdate: new Date().toISOString()
  },
  espocrm: {
    status: 'healthy',
    totalContacts: Math.floor(Math.random() * 1000) + 500,
    totalAccounts: Math.floor(Math.random() * 200) + 100,
    totalLeads: Math.floor(Math.random() * 150) + 50,
    totalOpportunities: Math.floor(Math.random() * 80) + 20,
    lastUpdate: new Date().toISOString()
  },
  mautic: {
    status: 'healthy',
    totalContacts: Math.floor(Math.random() * 2000) + 1000,
    activeCampaigns: Math.floor(Math.random() * 20) + 5,
    emailsSent: Math.floor(Math.random() * 10000) + 5000,
    openRate: (Math.random() * 30 + 15).toFixed(1),
    lastUpdate: new Date().toISOString()
  }
});

const generateAnalyticsData = () => ({
  realTimeMetrics: {
    activeUsers: Math.floor(Math.random() * 100) + 20,
    totalTickets: Math.floor(Math.random() * 500) + 200,
    resolvedToday: Math.floor(Math.random() * 50) + 10,
    averageResponseTime: Math.floor(Math.random() * 120) + 30,
    customerSatisfaction: (Math.random() * 2 + 3).toFixed(1)
  },
  serviceHealth: {
    api: 'healthy',
    database: 'healthy',
    websocket: 'healthy',
    uptime: '99.9%'
  },
  timestamp: new Date().toISOString()
});

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);
  connections.set(socket.id, {
    socket,
    subscriptions: new Set(),
    connectedAt: new Date()
  });

  // Handle subscription requests
  socket.on('subscribe', (data) => {
    const { channels } = data;
    const connection = connections.get(socket.id);
    
    if (connection && channels) {
      channels.forEach(channel => {
        connection.subscriptions.add(channel);
        
        if (!subscriptions.has(channel)) {
          subscriptions.set(channel, new Set());
        }
        subscriptions.get(channel).add(socket.id);
      });
      
      console.log(`Client ${socket.id} subscribed to channels:`, channels);
      
      // Send initial data
      socket.emit('dashboard_update', generateMockServiceData());
      socket.emit('analytics_update', generateAnalyticsData());
    }
  });

  // Handle sync triggers
  socket.on('trigger_sync', (data) => {
    const { service } = data;
    console.log(`Sync triggered for service: ${service}`);
    
    // Simulate sync process
    socket.emit('sync_status', {
      service,
      status: 'syncing',
      message: `Starting sync for ${service}...`
    });
    
    setTimeout(() => {
      socket.emit('sync_status', {
        service,
        status: 'completed',
        message: `Sync completed for ${service}`,
        timestamp: new Date().toISOString()
      });
      
      // Broadcast updated data
      broadcastToChannel('services', {
        type: 'service_update',
        service,
        data: generateMockServiceData()[service]
      });
    }, 2000);
  });

  // Handle dashboard data requests
  socket.on('request_dashboard_data', () => {
    socket.emit('dashboard_update', generateMockServiceData());
    socket.emit('analytics_update', generateAnalyticsData());
  });

  // Handle service configuration updates
  socket.on('service_config_update', (data) => {
    console.log('Service config updated:', data);
    
    broadcastToChannel('services', {
      type: 'config_update',
      service: data.service,
      config: data.config,
      timestamp: new Date().toISOString()
    });
  });

  // Handle disconnection
  socket.on('disconnect', (reason) => {
    console.log(`Client disconnected: ${socket.id}, reason: ${reason}`);
    
    // Clean up subscriptions
    const connection = connections.get(socket.id);
    if (connection) {
      connection.subscriptions.forEach(channel => {
        const channelSubs = subscriptions.get(channel);
        if (channelSubs) {
          channelSubs.delete(socket.id);
          if (channelSubs.size === 0) {
            subscriptions.delete(channel);
          }
        }
      });
    }
    
    connections.delete(socket.id);
  });
});

// Utility function to broadcast to specific channels
const broadcastToChannel = (channel, data) => {
  const channelSubs = subscriptions.get(channel);
  if (channelSubs) {
    channelSubs.forEach(socketId => {
      const connection = connections.get(socketId);
      if (connection) {
        connection.socket.emit(channel === 'services' ? 'service_update' : channel, data);
      }
    });
  }
};

// Periodic data updates
const startPeriodicUpdates = () => {
  // Update dashboard data every 30 seconds
  setInterval(() => {
    const dashboardData = generateMockServiceData();
    const analyticsData = generateAnalyticsData();
    
    broadcastToChannel('services', {
      type: 'periodic_update',
      data: dashboardData,
      timestamp: new Date().toISOString()
    });
    
    broadcastToChannel('analytics', analyticsData);
  }, 30000);

  // Send notifications every 2 minutes
  setInterval(() => {
    const notifications = [
      { type: 'info', message: 'System health check completed', timestamp: new Date().toISOString() },
      { type: 'success', message: 'All services are running smoothly', timestamp: new Date().toISOString() },
      { type: 'warning', message: 'High traffic detected on Chatwoot service', timestamp: new Date().toISOString() }
    ];
    
    const randomNotification = notifications[Math.floor(Math.random() * notifications.length)];
    
    broadcastToChannel('notifications', {
      type: 'notification',
      data: randomNotification
    });
  }, 120000);
};

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    connections: connections.size,
    subscriptions: Object.fromEntries(
      Array.from(subscriptions.entries()).map(([channel, subs]) => [channel, subs.size])
    ),
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

// Connection status endpoint
app.get('/status', (req, res) => {
  const connectionStats = Array.from(connections.entries()).map(([id, conn]) => ({
    id,
    connectedAt: conn.connectedAt,
    subscriptions: Array.from(conn.subscriptions)
  }));
  
  res.json({
    totalConnections: connections.size,
    connections: connectionStats,
    channels: Object.fromEntries(subscriptions.entries())
  });
});

// Start periodic updates
startPeriodicUpdates();

const PORT = process.env.WEBSOCKET_PORT || 8085;
server.listen(PORT, () => {
  console.log(`WebSocket server running on port ${PORT}`);
  console.log(`Health check available at http://localhost:${PORT}/health`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('Shutting down WebSocket server...');
  server.close(() => {
    console.log('WebSocket server closed');
    process.exit(0);
  });
});

module.exports = { app, server, io };
