const axios = require('axios');
const EventEmitter = require('events');

class ChatServiceConnector extends EventEmitter {
  constructor() {
    super();
    this.chatServiceUrl = process.env.CHAT_SERVICE_URL || 'http://localhost:3000';
    this.cache = new Map();
    this.syncInterval = null;
    this.isConnected = false;
    this.lastSync = null;
  }

  async initialize() {
    console.log('Initializing Chat Service Connector...');
    
    const isConnected = await this.testConnection();
    if (isConnected) {
      this.startPeriodicSync();
      this.isConnected = true;
      console.log('✅ Chat Service Connector initialized successfully');
      this.emit('connected');
    } else {
      this.isConnected = false;
      console.log('⚠️  Chat Service Connector initialized without connection (will use fallback data)');
      this.emit('disconnected');
    }
  }

  async testConnection() {
    try {
      const response = await axios.get(`${this.chatServiceUrl}/api/v1/fixidesk/conversations`, {
        timeout: 5000,
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      return response.status === 200;
    } catch (error) {
      console.warn(`⚠️  Chat service connection failed: ${error.message} (will continue without chat service)`);
      return false;
    }
  }

  async getConversations(tenantId, options = {}) {
    const cacheKey = `conversations_${tenantId}_${JSON.stringify(options)}`;
    
    if (this.cache.has(cacheKey)) {
      const cached = this.cache.get(cacheKey);
      if (Date.now() - cached.timestamp < 30000) { // 30 second cache
        return cached.data;
      }
    }

    try {
      const response = await axios.get(`${this.chatServiceUrl}/api/v1/fixidesk/conversations`, {
        headers: {
          'X-Tenant-ID': tenantId,
          'Content-Type': 'application/json'
        },
        params: {
          status: options.status || 'open',
          page: options.page || 1,
          per_page: options.limit || 20,
          sort_by: options.sortBy || 'created_at',
          order: options.order || 'desc'
        },
        timeout: 8000
      });

      const conversations = this.formatConversations(response.data);
      
      // Cache the result
      this.cache.set(cacheKey, {
        data: conversations,
        timestamp: Date.now()
      });

      return conversations;
    } catch (error) {
      console.error('Error fetching conversations:', error.message);
      return this.getFallbackConversations();
    }
  }

  async getConversation(tenantId, conversationId) {
    try {
      const response = await axios.get(`${this.chatServiceUrl}/api/v1/fixidesk/conversations/${conversationId}`, {
        headers: {
          'X-Tenant-ID': tenantId,
          'Content-Type': 'application/json'
        },
        timeout: 8000
      });

      return this.formatConversation(response.data);
    } catch (error) {
      console.error('Error fetching conversation:', error.message);
      return null;
    }
  }

  async getMessages(tenantId, conversationId, options = {}) {
    try {
      const response = await axios.get(`${this.chatServiceUrl}/api/v1/fixidesk/conversations/${conversationId}/messages`, {
        headers: {
          'X-Tenant-ID': tenantId,
          'Content-Type': 'application/json'
        },
        params: {
          page: options.page || 1,
          per_page: options.limit || 50,
          order: options.order || 'asc'
        },
        timeout: 8000
      });

      return this.formatMessages(response.data);
    } catch (error) {
      console.error('Error fetching messages:', error.message);
      return [];
    }
  }

  async sendMessage(tenantId, conversationId, messageData) {
    try {
      const response = await axios.post(`${this.chatServiceUrl}/api/v1/fixidesk/conversations/${conversationId}/messages`, {
        content: messageData.content,
        message_type: messageData.type || 'outgoing',
        private: messageData.private || false,
        content_type: messageData.contentType || 'text'
      }, {
        headers: {
          'X-Tenant-ID': tenantId,
          'Content-Type': 'application/json'
        },
        timeout: 8000
      });

      const message = this.formatMessage(response.data);
      
      // Emit real-time event
      this.emit('message.sent', {
        tenantId,
        conversationId,
        message
      });

      return message;
    } catch (error) {
      console.error('Error sending message:', error.message);
      throw error;
    }
  }

  async createConversation(tenantId, conversationData) {
    try {
      const response = await axios.post(`${this.chatServiceUrl}/api/v1/fixidesk/conversations`, {
        inbox_id: conversationData.inboxId,
        contact_id: conversationData.contactId,
        additional_attributes: conversationData.attributes || {},
        custom_attributes: conversationData.customAttributes || {}
      }, {
        headers: {
          'X-Tenant-ID': tenantId,
          'Content-Type': 'application/json'
        },
        timeout: 8000
      });

      const conversation = this.formatConversation(response.data);
      
      // Emit real-time event
      this.emit('conversation.created', {
        tenantId,
        conversation
      });

      return conversation;
    } catch (error) {
      console.error('Error creating conversation:', error.message);
      throw error;
    }
  }

  async getAgents(tenantId) {
    const cacheKey = `agents_${tenantId}`;
    
    if (this.cache.has(cacheKey)) {
      const cached = this.cache.get(cacheKey);
      if (Date.now() - cached.timestamp < 300000) { // 5 minute cache
        return cached.data;
      }
    }

    try {
      const response = await axios.get(`${this.chatServiceUrl}/api/v1/fixidesk/agents`, {
        headers: {
          'X-Tenant-ID': tenantId,
          'Content-Type': 'application/json'
        },
        timeout: 8000
      });

      const agents = response.data.map(agent => ({
        id: agent.id,
        name: agent.name,
        email: agent.email,
        avatar: agent.avatar_url,
        status: agent.availability_status,
        role: agent.role
      }));

      this.cache.set(cacheKey, {
        data: agents,
        timestamp: Date.now()
      });

      return agents;
    } catch (error) {
      console.error('Error fetching agents:', error.message);
      return [];
    }
  }

  async getChatAnalytics(tenantId, period = '7d') {
    try {
      const response = await axios.get(`${this.chatServiceUrl}/api/v1/fixidesk/reports/conversations`, {
        headers: {
          'X-Tenant-ID': tenantId,
          'Content-Type': 'application/json'
        },
        params: {
          type: 'account',
          since: this.getPeriodStart(period),
          until: new Date().toISOString()
        },
        timeout: 8000
      });

      return this.formatChatAnalytics(response.data);
    } catch (error) {
      console.error('Error fetching chat analytics:', error.message);
      return this.getFallbackAnalytics();
    }
  }

  formatConversations(data) {
    if (!data || !Array.isArray(data)) return [];
    
    return data.map(conv => this.formatConversation(conv));
  }

  formatConversation(conv) {
    return {
      id: conv.id,
      displayId: conv.display_id,
      status: conv.status,
      inboxId: conv.inbox_id,
      contactId: conv.contact_id,
      assigneeId: conv.assignee_id,
      createdAt: conv.created_at,
      updatedAt: conv.updated_at,
      lastActivityAt: conv.last_activity_at,
      unreadCount: conv.unread_count || 0,
      labels: conv.labels || [],
      customAttributes: conv.custom_attributes || {},
      contact: conv.contact ? {
        id: conv.contact.id,
        name: conv.contact.name,
        email: conv.contact.email,
        phone: conv.contact.phone_number,
        avatar: conv.contact.avatar_url
      } : null,
      assignee: conv.assignee ? {
        id: conv.assignee.id,
        name: conv.assignee.name,
        email: conv.assignee.email,
        avatar: conv.assignee.avatar_url
      } : null
    };
  }

  formatMessages(data) {
    if (!data || !Array.isArray(data)) return [];
    
    return data.map(msg => this.formatMessage(msg));
  }

  formatMessage(msg) {
    return {
      id: msg.id,
      content: msg.content,
      messageType: msg.message_type,
      contentType: msg.content_type,
      createdAt: msg.created_at,
      updatedAt: msg.updated_at,
      private: msg.private,
      senderId: msg.sender_id,
      sender: msg.sender ? {
        id: msg.sender.id,
        name: msg.sender.name,
        email: msg.sender.email,
        type: msg.sender.type
      } : null,
      attachments: msg.attachments || []
    };
  }

  formatChatAnalytics(data) {
    return {
      totalConversations: data.total_conversations || 0,
      openConversations: data.open_conversations || 0,
      resolvedConversations: data.resolved_conversations || 0,
      averageResponseTime: data.avg_first_response_time || 0,
      averageResolutionTime: data.avg_resolution_time || 0,
      satisfactionScore: data.csat_score || 0,
      messagesCount: data.total_messages || 0,
      agentActivity: data.agent_metrics || []
    };
  }

  getFallbackConversations() {
    return [
      {
        id: 'fallback-1',
        displayId: '#1001',
        status: 'open',
        inboxId: 1,
        contactId: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        unreadCount: 2,
        contact: {
          id: 1,
          name: 'Sample Customer',
          email: 'customer@example.com'
        }
      }
    ];
  }

  getFallbackAnalytics() {
    return {
      totalConversations: 150,
      openConversations: 25,
      resolvedConversations: 125,
      averageResponseTime: 300, // 5 minutes
      averageResolutionTime: 3600, // 1 hour
      satisfactionScore: 4.2,
      messagesCount: 1250,
      agentActivity: []
    };
  }

  getPeriodStart(period) {
    const now = new Date();
    const days = parseInt(period.replace('d', '')) || 7;
    const start = new Date(now.getTime() - (days * 24 * 60 * 60 * 1000));
    return start.toISOString();
  }

  startPeriodicSync() {
    // Sync every 30 seconds
    this.syncInterval = setInterval(async () => {
      try {
        await this.syncData();
        this.lastSync = new Date().toISOString();
      } catch (error) {
        console.error('Periodic sync error:', error.message);
      }
    }, 30000);
  }

  async syncData() {
    // Clear old cache entries
    const now = Date.now();
    for (const [key, value] of this.cache.entries()) {
      if (now - value.timestamp > 300000) { // 5 minutes
        this.cache.delete(key);
      }
    }

    // Emit sync event
    this.emit('data.synced', {
      timestamp: new Date().toISOString(),
      cacheSize: this.cache.size
    });
  }

  getConnectionStatus() {
    return {
      isConnected: this.isConnected,
      lastSync: this.lastSync,
      cacheSize: this.cache.size,
      serviceUrl: this.chatServiceUrl
    };
  }

  async shutdown() {
    console.log('Shutting down Chat Service Connector...');
    
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
    
    this.cache.clear();
    this.isConnected = false;
    this.emit('disconnected');
  }
}

module.exports = ChatServiceConnector;
