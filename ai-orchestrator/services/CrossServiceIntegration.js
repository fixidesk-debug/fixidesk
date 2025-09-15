const { EventEmitter } = require('events');
const WebSocket = require('ws');
const Redis = require('redis');

class CrossServiceIntegration extends EventEmitter {
    constructor() {
        super();
        this.serviceEndpoints = {
            crm: 'http://localhost:8083',
            marketing: 'http://localhost:8084',
            chat: 'http://localhost:3000',
            aiOrchestrator: 'http://localhost:8082'
        };
        
        this.redisClient = null;
        this.wsServer = null;
        this.connectedClients = new Map();
        this.serviceHealthStatus = new Map();
        this.dataCache = new Map();
        this.syncQueue = [];
        this.setupRedisConnection();
        // Disable WebSocket server to avoid port conflicts
        // this.setupWebSocketServer();
        this.initializeHealthMonitoring();
    }

    async setupRedisConnection() {
        try {
            const redisUrl = process.env.REDIS_URL || 'redis://redis:6379';
            this.redisClient = Redis.createClient({
                url: redisUrl,
                retryDelayOnFailover: 100,
                enableReadyCheck: false,
                maxRetriesPerRequest: null
            });

            this.redisClient.on('connect', () => {
                console.log('Redis connected for cross-service integration');
            });

            this.redisClient.on('error', (err) => {
                console.error('Redis connection error:', err);
            });

            await this.redisClient.connect();
            
            // Subscribe to service events
            await this.subscribeToServiceEvents();
        } catch (error) {
            console.error('Failed to setup Redis connection:', error);
        }
    }

    setupWebSocketServer() {
        const wsPort = process.env.CROSS_SERVICE_WS_PORT || 8087;
        try {
            this.wsServer = new WebSocket.Server({ port: wsPort });
        } catch (error) {
            console.warn(`Failed to start WebSocket server on port ${wsPort}:`, error.message);
            return;
        }
        
        this.wsServer.on('connection', (ws, req) => {
            const clientId = this.generateClientId();
            this.connectedClients.set(clientId, {
                ws,
                connectedAt: new Date(),
                lastPing: new Date(),
                subscriptions: new Set()
            });

            ws.on('message', async (message) => {
                try {
                    const data = JSON.parse(message);
                    await this.handleWebSocketMessage(clientId, data);
                } catch (error) {
                    console.error('WebSocket message error:', error);
                }
            });

            ws.on('close', () => {
                this.connectedClients.delete(clientId);
            });

            // Send connection confirmation
            ws.send(JSON.stringify({
                type: 'connection_established',
                clientId,
                timestamp: new Date()
            }));
        });

        console.log(`WebSocket server started on port ${wsPort}`);
    }

    async subscribeToServiceEvents() {
        const eventChannels = [
            'crm:contact:created',
            'crm:contact:updated',
            'crm:lead:created',
            'crm:opportunity:created',
            'marketing:campaign:triggered',
            'marketing:email:sent',
            'marketing:email:opened',
            'chat:conversation:created',
            'chat:message:received',
            'chat:conversation:resolved',
            'calls:call:received',
            'calls:call:completed',
            'ai:decision:made',
            'ai:escalation:triggered'
        ];

        for (const channel of eventChannels) {
            await this.redisClient.subscribe(channel, (message) => {
                this.handleServiceEvent(channel, JSON.parse(message));
            });
        }
    }

    async handleServiceEvent(channel, eventData) {
        const [service, entity, action] = channel.split(':');
        
        // Process cross-service integrations
        switch (channel) {
            case 'crm:contact:created':
                await this.handleNewContact(eventData);
                break;
            case 'crm:lead:created':
                await this.handleNewLead(eventData);
                break;
            case 'chat:message:received':
                await this.handleChatMessage(eventData);
                break;
            case 'calls:call:received':
                await this.handleIncomingCall(eventData);
                break;
            case 'marketing:email:opened':
                await this.handleEmailEngagement(eventData);
                break;
            case 'ai:decision:made':
                await this.handleAIDecision(eventData);
                break;
        }

        // Broadcast to subscribed WebSocket clients
        this.broadcastToSubscribers(channel, eventData);
        
        // Update unified customer timeline
        await this.updateUnifiedTimeline(eventData);
    }

    async handleNewContact(eventData) {
        const { contactId, tenantId, contactData } = eventData;
        
        try {
            // Sync to marketing service
            await this.syncContactToMarketing(contactId, tenantId, contactData);
            
            // Create chat profile
            await this.createChatProfile(contactId, tenantId, contactData);
            
            // Initialize customer journey
            await this.initializeCustomerJourney(contactId, tenantId, 'lead_journey');
            
            // Trigger AI analysis
            await this.triggerAIContactAnalysis(contactId, tenantId, contactData);
            
        } catch (error) {
            console.error('Error handling new contact:', error);
        }
    }

    async handleNewLead(eventData) {
        const { leadId, tenantId, leadData } = eventData;
        
        try {
            // AI lead scoring
            const leadScore = await this.calculateAILeadScore(leadData);
            
            // Update CRM with AI score
            await this.updateCRMLeadScore(leadId, tenantId, leadScore);
            
            // Trigger marketing automation
            if (leadScore.score > 70) {
                await this.triggerHighValueLeadCampaign(leadId, tenantId);
            } else {
                await this.triggerNurtureCampaign(leadId, tenantId);
            }
            
            // Schedule AI follow-up
            await this.scheduleAIFollowUp(leadId, tenantId, leadScore);
            
        } catch (error) {
            console.error('Error handling new lead:', error);
        }
    }

    async handleChatMessage(eventData) {
        const { conversationId, messageId, content, customerId, tenantId } = eventData;
        
        try {
            // Get customer context from CRM
            const customerContext = await this.getCustomerContext(customerId, tenantId);
            
            // AI message analysis
            const analysis = await this.analyzeMessage(content, customerContext);
            
            // Update CRM interaction history
            await this.updateCRMInteraction(customerId, tenantId, {
                type: 'chat',
                content,
                sentiment: analysis.sentiment,
                intent: analysis.intent,
                timestamp: new Date()
            });
            
            // Trigger AI response if appropriate
            if (analysis.shouldAutoRespond) {
                await this.triggerAIResponse(conversationId, analysis, customerContext);
            }
            
            // Check for escalation triggers
            if (analysis.escalationRequired) {
                await this.triggerEscalation(conversationId, analysis, customerContext);
            }
            
        } catch (error) {
            console.error('Error handling chat message:', error);
        }
    }

    async handleIncomingCall(eventData) {
        const { callSid, from, to, tenantId } = eventData;
        
        try {
            // Identify customer
            const customerId = await this.identifyCustomerByPhone(from, tenantId);
            
            if (customerId) {
                // Get unified customer profile
                const customerProfile = await this.getUnifiedCustomerProfile(customerId, tenantId);
                
                // AI call routing decision
                const routingDecision = await this.makeCallRoutingDecision(customerProfile, eventData);
                
                // Execute routing decision
                await this.executeCallRouting(callSid, routingDecision, customerProfile);
                
                // Log call in CRM
                await this.logCallInCRM(customerId, tenantId, {
                    callSid,
                    direction: 'inbound',
                    routing: routingDecision.action,
                    timestamp: new Date()
                });
            }
            
        } catch (error) {
            console.error('Error handling incoming call:', error);
        }
    }

    async handleEmailEngagement(eventData) {
        const { emailId, contactId, tenantId, campaignId } = eventData;
        
        try {
            // Update CRM engagement score
            await this.updateCRMEngagementScore(contactId, tenantId, 'email_open');
            
            // Trigger follow-up actions based on AI analysis
            const engagementAnalysis = await this.analyzeEmailEngagement(eventData);
            
            if (engagementAnalysis.highIntent) {
                // Schedule sales follow-up
                await this.scheduleCallFollowUp(contactId, tenantId, 'high_intent');
            }
            
            // Update marketing automation
            await this.updateMarketingAutomation(contactId, tenantId, engagementAnalysis);
            
        } catch (error) {
            console.error('Error handling email engagement:', error);
        }
    }

    async handleAIDecision(eventData) {
        const { decisionId, customerId, tenantId, decision, context } = eventData;
        
        try {
            // Execute cross-service actions based on AI decision
            for (const action of decision.actions || []) {
                await this.executeAIAction(action, customerId, tenantId, context);
            }
            
            // Log decision in analytics
            await this.logAIDecision(decisionId, customerId, tenantId, decision);
            
        } catch (error) {
            console.error('Error handling AI decision:', error);
        }
    }

    async syncContactToMarketing(contactId, tenantId, contactData) {
        try {
            const response = await fetch(`${this.serviceEndpoints.marketing}/api/marketing/contacts`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Tenant-ID': tenantId
                },
                body: JSON.stringify({
                    externalId: contactId,
                    email: contactData.email,
                    firstName: contactData.firstName,
                    lastName: contactData.lastName,
                    phone: contactData.phone,
                    company: contactData.company,
                    source: 'crm_sync'
                })
            });
            
            if (!response.ok) {
                throw new Error(`Failed to sync contact to marketing: ${response.statusText}`);
            }
            
        } catch (error) {
            console.error('Error syncing contact to marketing:', error);
        }
    }

    async createChatProfile(contactId, tenantId, contactData) {
        try {
            const response = await fetch(`${this.serviceEndpoints.chat}/api/v1/fixidesk/contacts`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Tenant-ID': tenantId
                },
                body: JSON.stringify({
                    name: `${contactData.firstName} ${contactData.lastName}`,
                    email: contactData.email,
                    phone_number: contactData.phone,
                    identifier: contactId,
                    custom_attributes: {
                        crm_id: contactId,
                        company: contactData.company,
                        source: 'crm_sync'
                    }
                })
            });
            
            if (!response.ok) {
                throw new Error(`Failed to create chat profile: ${response.statusText}`);
            }
            
        } catch (error) {
            console.error('Error creating chat profile:', error);
        }
    }

    async getUnifiedCustomerProfile(customerId, tenantId) {
        const cacheKey = `unified_profile:${tenantId}:${customerId}`;
        
        // Check cache first
        if (this.dataCache.has(cacheKey)) {
            const cached = this.dataCache.get(cacheKey);
            if (Date.now() - cached.timestamp < 300000) { // 5 minutes cache
                return cached.data;
            }
        }
        
        try {
            const [crmData, marketingData, chatData] = await Promise.all([
                this.fetchCRMData(customerId, tenantId),
                this.fetchMarketingData(customerId, tenantId),
                this.fetchChatData(customerId, tenantId)
            ]);
            
            const unifiedProfile = {
                id: customerId,
                tenantId,
                crm: crmData,
                marketing: marketingData,
                chat: chatData,
                lastUpdated: new Date(),
                unifiedScore: this.calculateUnifiedScore(crmData, marketingData, chatData)
            };
            
            // Cache the profile
            this.dataCache.set(cacheKey, {
                data: unifiedProfile,
                timestamp: Date.now()
            });
            
            return unifiedProfile;
            
        } catch (error) {
            console.error('Error getting unified customer profile:', error);
            return null;
        }
    }

    async fetchCRMData(customerId, tenantId) {
        try {
            const response = await fetch(`${this.serviceEndpoints.crm}/api/crm/contacts/${customerId}`, {
                headers: { 'X-Tenant-ID': tenantId }
            });
            return response.ok ? await response.json() : null;
        } catch (error) {
            console.error('Error fetching CRM data:', error);
            return null;
        }
    }

    async fetchMarketingData(customerId, tenantId) {
        try {
            const response = await fetch(`${this.serviceEndpoints.marketing}/api/marketing/contacts?external_id=${customerId}`, {
                headers: { 'X-Tenant-ID': tenantId }
            });
            return response.ok ? await response.json() : null;
        } catch (error) {
            console.error('Error fetching marketing data:', error);
            return null;
        }
    }

    async fetchChatData(customerId, tenantId) {
        try {
            const response = await fetch(`${this.serviceEndpoints.chat}/api/v1/fixidesk/contacts?identifier=${customerId}`, {
                headers: { 'X-Tenant-ID': tenantId }
            });
            return response.ok ? await response.json() : null;
        } catch (error) {
            console.error('Error fetching chat data:', error);
            return null;
        }
    }

    async executeAIAction(action, customerId, tenantId, context) {
        switch (action.type) {
            case 'send_email':
                await this.sendMarketingEmail(customerId, tenantId, action.data);
                break;
            case 'create_task':
                await this.createCRMTask(customerId, tenantId, action.data);
                break;
            case 'schedule_call':
                await this.scheduleCall(customerId, tenantId, action.data);
                break;
            case 'send_chat_message':
                await this.sendChatMessage(action.conversationId, action.data);
                break;
            case 'update_lead_score':
                await this.updateLeadScore(customerId, tenantId, action.data);
                break;
            case 'trigger_campaign':
                await this.triggerCampaign(customerId, tenantId, action.data);
                break;
        }
    }

    async updateUnifiedTimeline(eventData) {
        const timelineEntry = {
            id: this.generateId(),
            customerId: eventData.customerId,
            tenantId: eventData.tenantId,
            timestamp: new Date(),
            source: eventData.source || 'unknown',
            type: eventData.type || 'interaction',
            data: eventData,
            aiAnalysis: eventData.aiAnalysis || null
        };
        
        // Store in Redis for real-time access
        const timelineKey = `timeline:${eventData.tenantId}:${eventData.customerId}`;
        await this.redisClient.lpush(timelineKey, JSON.stringify(timelineEntry));
        
        // Keep only last 100 entries
        await this.redisClient.ltrim(timelineKey, 0, 99);
        
        // Broadcast timeline update
        this.broadcastToSubscribers('timeline:updated', {
            customerId: eventData.customerId,
            tenantId: eventData.tenantId,
            entry: timelineEntry
        });
    }

    broadcastToSubscribers(channel, data) {
        for (const [clientId, client] of this.connectedClients) {
            if (client.subscriptions.has(channel) || client.subscriptions.has('*')) {
                try {
                    client.ws.send(JSON.stringify({
                        type: 'event',
                        channel,
                        data,
                        timestamp: new Date()
                    }));
                } catch (error) {
                    console.error(`Error broadcasting to client ${clientId}:`, error);
                }
            }
        }
    }

    async handleWebSocketMessage(clientId, message) {
        const client = this.connectedClients.get(clientId);
        if (!client) return;
        
        switch (message.type) {
            case 'subscribe':
                client.subscriptions.add(message.channel);
                break;
            case 'unsubscribe':
                client.subscriptions.delete(message.channel);
                break;
            case 'get_timeline':
                const timeline = await this.getCustomerTimeline(message.customerId, message.tenantId);
                client.ws.send(JSON.stringify({
                    type: 'timeline_data',
                    customerId: message.customerId,
                    timeline
                }));
                break;
            case 'ping':
                client.lastPing = new Date();
                client.ws.send(JSON.stringify({ type: 'pong' }));
                break;
        }
    }

    async getCustomerTimeline(customerId, tenantId) {
        const timelineKey = `timeline:${tenantId}:${customerId}`;
        const entries = await this.redisClient.lrange(timelineKey, 0, -1);
        return entries.map(entry => JSON.parse(entry));
    }

    calculateUnifiedScore(crmData, marketingData, chatData) {
        let score = 50; // Base score
        
        if (crmData?.aiScore) score += (crmData.aiScore - 50) * 0.4;
        if (marketingData?.engagementScore) score += (marketingData.engagementScore - 50) * 0.3;
        if (chatData?.satisfactionScore) score += (chatData.satisfactionScore - 3) * 10 * 0.3;
        
        return Math.max(0, Math.min(100, score));
    }

    generateClientId() {
        return `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    generateId() {
        return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    async initializeHealthMonitoring() {
        setInterval(async () => {
            await this.checkServiceHealth();
        }, 30000); // Check every 30 seconds
    }

    async checkServiceHealth() {
        for (const [serviceName, endpoint] of Object.entries(this.serviceEndpoints)) {
            try {
                const response = await fetch(`${endpoint}/health`, { timeout: 5000 });
                this.serviceHealthStatus.set(serviceName, {
                    status: response.ok ? 'healthy' : 'unhealthy',
                    lastCheck: new Date(),
                    responseTime: Date.now() - response.timestamp
                });
            } catch (error) {
                this.serviceHealthStatus.set(serviceName, {
                    status: 'error',
                    lastCheck: new Date(),
                    error: error.message
                });
            }
        }
        
        // Broadcast health status
        this.broadcastToSubscribers('health:status', {
            services: Object.fromEntries(this.serviceHealthStatus)
        });
    }
}

module.exports = CrossServiceIntegration;
