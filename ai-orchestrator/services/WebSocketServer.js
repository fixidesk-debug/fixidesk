const { Server } = require('socket.io');
const http = require('http');
const cors = require('cors');

class WebSocketServer {
  constructor(port = 8085) {
    this.port = port;
    this.server = null;
    this.io = null;
    this.connectedClients = new Map();
    this.subscriptions = new Map(); // tenantId -> Set of socket IDs
    this.updateInterval = null;
  }

  initialize() {
    // Create HTTP server
    this.server = http.createServer();
    
    // Initialize Socket.IO with CORS
    this.io = new Server(this.server, {
      cors: {
        origin: ["http://localhost:5173", "http://localhost:3000", "https://fixidesk.help", "https://www.fixidesk.help"],
        methods: ["GET", "POST"],
        credentials: true
      },
      transports: ['websocket', 'polling']
    });

    this.setupEventHandlers();
    this.startPeriodicUpdates();

    return new Promise((resolve, reject) => {
      this.server.listen(this.port, (err) => {
        if (err) {
          console.error('WebSocket server failed to start:', err);
          reject(err);
        } else {
          console.log(`WebSocket server running on port ${this.port}`);
          resolve();
        }
      });
    });
  }

  setupEventHandlers() {
    this.io.on('connection', (socket) => {
      console.log(`Client connected: ${socket.id}`);
      
      // Store client connection
      this.connectedClients.set(socket.id, {
        socket,
        tenantId: null,
        channels: new Set(),
        connectedAt: new Date()
      });

      // Handle subscription to analytics channels
      socket.on('subscribe', (data) => {
        const { channels = [], tenantId = 'default' } = data;
        const client = this.connectedClients.get(socket.id);
        
        if (client) {
          client.tenantId = tenantId;
          channels.forEach(channel => client.channels.add(channel));
          
          // Add to tenant subscriptions
          if (!this.subscriptions.has(tenantId)) {
            this.subscriptions.set(tenantId, new Set());
          }
          this.subscriptions.get(tenantId).add(socket.id);
          
          console.log(`Client ${socket.id} subscribed to channels: ${channels.join(', ')} for tenant: ${tenantId}`);
          
          // Send initial data
          this.sendInitialData(socket, tenantId, channels);
        }
      });

      // Handle unsubscription
      socket.on('unsubscribe', (data) => {
        const { channels = [], tenantId = 'default' } = data;
        const client = this.connectedClients.get(socket.id);
        
        if (client) {
          channels.forEach(channel => client.channels.delete(channel));
          console.log(`Client ${socket.id} unsubscribed from channels: ${channels.join(', ')}`);
        }
      });

      // Handle manual update requests
      socket.on('request_update', (data) => {
        const { type, tenantId = 'default' } = data;
        console.log(`Manual update requested: ${type} for tenant: ${tenantId}`);
        this.sendUpdateToClient(socket, type, tenantId);
      });

      // Handle disconnection
      socket.on('disconnect', (reason) => {
        console.log(`Client disconnected: ${socket.id}, reason: ${reason}`);
        const client = this.connectedClients.get(socket.id);
        
        if (client && client.tenantId) {
          const tenantSockets = this.subscriptions.get(client.tenantId);
          if (tenantSockets) {
            tenantSockets.delete(socket.id);
            if (tenantSockets.size === 0) {
              this.subscriptions.delete(client.tenantId);
            }
          }
        }
        
        this.connectedClients.delete(socket.id);
      });

      // Handle errors
      socket.on('error', (error) => {
        console.error(`Socket error for client ${socket.id}:`, error);
      });
    });
  }

  async sendInitialData(socket, tenantId, channels) {
    try {
      for (const channel of channels) {
        await this.sendUpdateToClient(socket, channel, tenantId);
      }
    } catch (error) {
      console.error('Error sending initial data:', error);
    }
  }

  async sendUpdateToClient(socket, type, tenantId) {
    try {
      let data = {};
      
      switch (type) {
        case 'analytics':
          data = await this.generateAnalyticsData(tenantId);
          socket.emit('analytics_update', {
            type: 'metrics',
            data,
            timestamp: Date.now()
          });
          break;
          
        case 'crm':
          data = await this.generateCRMData(tenantId);
          socket.emit('crm_update', data);
          break;
          
        case 'marketing':
          data = await this.generateMarketingData(tenantId);
          socket.emit('marketing_update', data);
          break;
          
        case 'chat':
          data = await this.generateChatData(tenantId);
          socket.emit('chat_update', data);
          break;
          
        case 'performance':
          data = await this.generatePerformanceData(tenantId);
          socket.emit('performance_update', data);
          break;
          
        case 'alerts':
          data = await this.generateAlerts(tenantId);
          if (data.length > 0) {
            data.forEach(alert => socket.emit('alert', alert));
          }
          break;
      }
    } catch (error) {
      console.error(`Error sending ${type} update:`, error);
    }
  }

  // Broadcast updates to all subscribed clients
  broadcastUpdate(type, data, tenantId = 'default') {
    const tenantSockets = this.subscriptions.get(tenantId);
    if (!tenantSockets) return;

    tenantSockets.forEach(socketId => {
      const client = this.connectedClients.get(socketId);
      if (client && client.channels.has(type)) {
        client.socket.emit(`${type}_update`, {
          type,
          data,
          timestamp: Date.now()
        });
      }
    });
  }

  // Generate mock analytics data (replace with real data sources)
  async generateAnalyticsData(tenantId) {
    return {
      totalUsers: Math.floor(Math.random() * 1000) + 500,
      activeUsers: Math.floor(Math.random() * 200) + 100,
      newUsersToday: Math.floor(Math.random() * 50) + 10,
      totalTickets: Math.floor(Math.random() * 500) + 200,
      openTickets: Math.floor(Math.random() * 50) + 10,
      resolvedTickets: Math.floor(Math.random() * 400) + 150,
      avgResolutionTime: `${Math.floor(Math.random() * 120) + 30}m`
    };
  }

  async generateCRMData(tenantId) {
    // Generate mock CRM data - replace with real data from orchestrator
    return {
      type: 'crm_update',
      data: {
        totalCustomers: 2847 + Math.floor(Math.random() * 10),
        activeLeads: 156 + Math.floor(Math.random() * 5),
        monthlyRevenue: 89500 + Math.floor(Math.random() * 1000),
        conversionRate: (12.4 + Math.random() * 0.5).toFixed(1)
      },
      timestamp: Date.now()
    };
  }

  async generateMarketingData(tenantId) {
    // Generate marketing data for real-time updates
    return {
      type: 'marketing_update',
      data: {
        totalCampaigns: 24 + Math.floor(Math.random() * 3),
        activeCampaigns: 8 + Math.floor(Math.random() * 2),
        emailsSent: 45230 + Math.floor(Math.random() * 100),
        openRate: (24.5 + Math.random() * 2).toFixed(1),
        clickRate: (3.8 + Math.random() * 0.5).toFixed(1),
        conversionRate: (2.1 + Math.random() * 0.3).toFixed(1),
        totalRevenue: 89500 + Math.floor(Math.random() * 2000),
        recentActivity: [
          {
            type: 'campaign_sent',
            campaign: 'Summer Sale 2024',
            count: Math.floor(Math.random() * 500) + 100,
            timestamp: Date.now()
          }
        ]
      },
      timestamp: Date.now()
    };
  }

  async generateChatData(tenantId) {
    // Generate chat data for real-time updates
    return {
      type: 'chat_update',
      data: {
        totalConversations: 156 + Math.floor(Math.random() * 10),
        activeConversations: 23 + Math.floor(Math.random() * 5),
        resolvedConversations: 133 + Math.floor(Math.random() * 8),
        averageResponseTime: Math.floor(Math.random() * 300) + 120, // seconds
        averageResolutionTime: Math.floor(Math.random() * 1800) + 600, // seconds
        satisfactionScore: (4.2 + Math.random() * 0.6).toFixed(1),
        onlineAgents: 8 + Math.floor(Math.random() * 3),
        queuedMessages: Math.floor(Math.random() * 15),
        recentActivity: [
          {
            type: 'message_received',
            conversationId: `conv_${Math.floor(Math.random() * 1000)}`,
            customerName: 'Customer ' + Math.floor(Math.random() * 100),
            timestamp: Date.now()
          },
          {
            type: 'conversation_resolved',
            conversationId: `conv_${Math.floor(Math.random() * 1000)}`,
            agentName: 'Agent ' + Math.floor(Math.random() * 10),
            timestamp: Date.now() - Math.floor(Math.random() * 300000)
          }
        ]
      },
      timestamp: Date.now()
    };
  }

  async generatePerformanceData(tenantId) {
    return {
      currentMetrics: {
        activeUsers: Math.floor(Math.random() * 200) + 100,
        ongoingChats: Math.floor(Math.random() * 50) + 10,
        pendingTickets: Math.floor(Math.random() * 20) + 5,
        uptime: (99 + Math.random()).toFixed(1)
      },
      responseTime: Math.floor(Math.random() * 500) + 200,
      throughput: Math.floor(Math.random() * 1000) + 500,
      errorRate: (Math.random() * 2).toFixed(2)
    };
  }

  async generateAlerts(tenantId) {
    const alerts = [];
    
    // Random chance of generating alerts
    if (Math.random() < 0.3) {
      alerts.push({
        id: Date.now(),
        type: 'warning',
        title: 'High Response Time',
        message: 'Average response time is above threshold',
        timestamp: Date.now(),
        tenantId
      });
    }
    
    if (Math.random() < 0.1) {
      alerts.push({
        id: Date.now() + 1,
        type: 'error',
        title: 'Service Degradation',
        message: 'Some services are experiencing issues',
        timestamp: Date.now(),
        tenantId
      });
    }
    
    return alerts;
  }

  // Start periodic updates every 30 seconds
  startPeriodicUpdates() {
    this.updateInterval = setInterval(() => {
      this.subscriptions.forEach((socketIds, tenantId) => {
        if (socketIds.size > 0) {
          // Send updates to all channels for this tenant
          ['analytics', 'crm', 'performance'].forEach(async (type) => {
            try {
              let data;
              switch (type) {
                case 'analytics':
                  data = await this.generateAnalyticsData(tenantId);
                  break;
                case 'crm':
                  data = await this.generateCRMData(tenantId);
                  break;
                case 'performance':
                  data = await this.generatePerformanceData(tenantId);
                  break;
              }
              
              this.broadcastUpdate(type, data, tenantId);
            } catch (error) {
              console.error(`Error in periodic update for ${type}:`, error);
            }
          });
        }
      });
    }, 30000); // 30 seconds
  }

  // Get connection statistics
  getStats() {
    return {
      connectedClients: this.connectedClients.size,
      tenantSubscriptions: Array.from(this.subscriptions.entries()).map(([tenantId, sockets]) => ({
        tenantId,
        connections: sockets.size
      })),
      uptime: process.uptime()
    };
  }

  // Graceful shutdown
  async shutdown() {
    console.log('Shutting down WebSocket server...');
    
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
    }
    
    if (this.io) {
      this.io.close();
    }
    
    if (this.server) {
      return new Promise((resolve) => {
        this.server.close(() => {
          console.log('WebSocket server shut down');
          resolve();
        });
      });
    }
  }
}

module.exports = WebSocketServer;
