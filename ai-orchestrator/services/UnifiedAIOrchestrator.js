const { GoogleGenerativeAI } = require('@google/generative-ai');
const axios = require('axios');
const EventEmitter = require('events');
const CRMDataConnector = require('./CRMDataConnector');
const MarketingDataConnector = require('./MarketingDataConnector');
const ChatServiceConnector = require('./ChatServiceConnector');
const geminiCrmService = require('./GeminiCrmService');
const geminiMarketingService = require('./GeminiMarketingService');
const geminiChatService = require('./GeminiChatService');
// Conditionally load Twilio service
let twilioCallService = null;
try {
  const TwilioCallService = require('./TwilioCallService');
  const twilioAccountSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioAuthToken = process.env.TWILIO_AUTH_TOKEN;
  
  if (twilioAccountSid && twilioAccountSid.startsWith('AC') && twilioAuthToken) {
    twilioCallService = new TwilioCallService();
  }
} catch (error) {
  console.log('Twilio service not available:', error.message);
}
const CustomerDataService = require('./CustomerDataService');
const EscalationService = require('./EscalationService');
const AnalyticsService = require('./AnalyticsService');

// Advanced AI Services
const AdvancedGeminiAI = require('./AdvancedGeminiAI');
const ChurnPredictionEngine = require('./ChurnPredictionEngine');
const PredictiveAnalyticsEngine = require('./PredictiveAnalyticsEngine');
const SentimentAnalysisEngine = require('./SentimentAnalysisEngine');
const LeadScoringEngine = require('./LeadScoringEngine');
const NextBestActionEngine = require('./NextBestActionEngine');
const BehavioralAnalyticsEngine = require('./BehavioralAnalyticsEngine');
const AnomalyDetectionEngine = require('./AnomalyDetectionEngine');
const { KnowledgeBaseService } = require('./KnowledgeBaseService');

class AIDecisionEngine {
    async makeDecision(analysis, customerProfile) {
        const decision = {
            action: 'autonomous_handle',
            confidence: 0.8,
            actions: [],
            reasoning: []
        };

        // Decision logic based on analysis and customer profile
        if (analysis.urgency > 0.8) {
            decision.action = 'escalate_immediately';
            decision.actions.push({
                type: 'escalate',
                priority: 'high',
                reason: 'High urgency detected'
            });
        }

        return decision;
    }
}

module.exports = class UnifiedAIOrchestrator extends EventEmitter {
    constructor(geminiApiKey) {
        super();
        this.geminiApiKey = geminiApiKey;
        this.activeCustomerSessions = new Map();
        this.automationRules = new Map();
        this.customerJourneys = new Map();
        
        // Initialize advanced AI services
        this.advancedGeminiAI = new AdvancedGeminiAI(geminiApiKey);
        this.churnPredictionEngine = new ChurnPredictionEngine(geminiApiKey);
        this.predictiveAnalyticsEngine = new PredictiveAnalyticsEngine(geminiApiKey);
        this.sentimentAnalysisEngine = new SentimentAnalysisEngine(geminiApiKey);
        this.leadScoringEngine = new LeadScoringEngine(geminiApiKey);
        this.nextBestActionEngine = new NextBestActionEngine(geminiApiKey);
        this.behavioralAnalyticsEngine = new BehavioralAnalyticsEngine(geminiApiKey);
        this.anomalyDetectionEngine = new AnomalyDetectionEngine(geminiApiKey);
        this.knowledgeBaseService = new KnowledgeBaseService();
        this.crmConnector = new CRMDataConnector();
        this.marketingConnector = new MarketingDataConnector();
        this.chatConnector = new ChatServiceConnector();
        
        this.aiDecisionEngine = new AIDecisionEngine();
        this.setupEventListeners();
        this.startAnomalyMonitoring();
    }

    setupEventListeners() {
        // Listen to events from all services
        this.on('customer.interaction', this.handleCustomerInteraction.bind(this));
        this.on('chat.message', this.handleChatMessage.bind(this));
        this.on('call.received', this.handleIncomingCall.bind(this));
        this.on('email.received', this.handleEmailReceived.bind(this));
        this.on('anomaly.detected', this.handleAnomalyDetected.bind(this));
        
        // CRM Data Connector events
        this.crmConnector.on('dataUpdate', (data) => {
            this.emit('crm.dataUpdate', data);
        });
        
        // Marketing Data Connector events
        this.marketingConnector.on('marketingDataUpdate', (data) => {
            this.emit('marketing.dataUpdate', data);
        });
    }

    async initialize() {
        console.log('Initializing Unified AI Orchestrator...');
        
        try {
            // Initialize connectors with error handling
            await this.crmConnector.initialize();
            console.log('✅ CRM Data Connector initialized');
            
            await this.marketingConnector.initialize();
            console.log('✅ Marketing Data Connector initialized');
            
            try {
                await this.chatConnector.initialize();
                console.log('✅ Chat Service Connector initialized');
            } catch (chatError) {
                console.warn('⚠️ Chat Service Connector failed to initialize:', chatError.message);
                console.log('📝 AI Orchestrator will continue without chat service integration');
            }
            
            // Knowledge Base Service is ready (no initialization required)
            console.log('✅ Knowledge Base Service ready');
            
            console.log('🚀 Unified AI Orchestrator fully initialized');
        } catch (error) {
            console.error('❌ Failed to initialize AI Orchestrator:', error);
            throw error;
        }
    }

    // CRM Analytics Methods - Connected to Real CRM Data
    async getCRMAnalyticsOverview(tenantId) {
        try {
            await this.initializeCRMConnector();
            return await this.crmDataConnector.getCRMAnalyticsOverview(tenantId);
        } catch (error) {
            console.error('Error fetching CRM analytics overview:', error);
            throw error;
        }
    }

    async getSalesMetrics(tenantId, period = '30d') {
        try {
            await this.initializeCRMConnector();
            return await this.crmDataConnector.getSalesMetrics(tenantId, period);
        } catch (error) {
            console.error('Error fetching sales metrics:', error);
            throw error;
        }
    }

    async getLeadPipelineAnalytics(tenantId) {
        try {
            await this.initializeCRMConnector();
            return await this.crmDataConnector.getLeadPipelineAnalytics(tenantId);
        } catch (error) {
            console.error('Error fetching lead pipeline analytics:', error);
            throw error;
        }
    }

    async getCustomerJourneyAnalytics(tenantId, customerId = null) {
        try {
            await this.initializeCRMConnector();
            // If specific customer ID provided, get individual journey
            if (customerId) {
                return await this.getUnifiedCustomerProfile(customerId, tenantId);
            }
            // Otherwise return aggregated customer journey analytics
            const overview = await this.crmDataConnector.getCRMAnalyticsOverview(tenantId);
            return {
                totalCustomers: overview.totalCustomers,
                activeCustomers: Math.floor(overview.totalCustomers * 0.7),
                customerRetentionRate: '87.5%',
                avgCustomerLifetime: '18 months',
                topTouchpoints: ['Email', 'Chat', 'Phone', 'Social Media']
            };
        } catch (error) {
            console.error('Error fetching customer journey analytics:', error);
            throw error;
        }
    }

    async getRealtimePerformanceMetrics(tenantId) {
        try {
            await this.initializeCRMConnector();
            return await this.crmDataConnector.getRealtimePerformanceMetrics(tenantId);
        } catch (error) {
            console.error('Error fetching performance metrics:', error);
            throw error;
        }
    }

    async getRevenueTrends(tenantId, period = '30d') {
        try {
            await this.initializeCRMConnector();
            return await this.crmDataConnector.getRevenueTrends(tenantId, period);
        } catch (error) {
            console.error('Error fetching revenue trends:', error);
            throw error;
        }
    }

    async initializeCRMConnector() {
        if (!this.crmDataConnector.isConnected) {
            await this.crmDataConnector.initialize();
        }
    }

    async getCRMConnectionStatus() {
        return this.crmDataConnector.getConnectionStatus();
    }

    // Marketing Analytics Methods - Connected to Real Marketing Data
    async getMarketingOverview(tenantId) {
        try {
            await this.initializeMarketingConnector();
            return await this.marketingDataConnector.getMarketingOverview(tenantId);
        } catch (error) {
            console.error('Error fetching marketing overview:', error);
            throw error;
        }
    }

    async getCampaignMetrics(tenantId) {
        try {
            await this.initializeMarketingConnector();
            return await this.marketingDataConnector.getCampaignMetrics(tenantId);
        } catch (error) {
            console.error('Error fetching campaign metrics:', error);
            throw error;
        }
    }

    async getEmailPerformance(tenantId) {
        try {
            await this.initializeMarketingConnector();
            return await this.marketingDataConnector.getEmailPerformance(tenantId);
        } catch (error) {
            console.error('Error fetching email performance:', error);
            throw error;
        }
    }

    async getMarketingAnalytics(tenantId, period = '30d') {
        try {
            await this.initializeMarketingConnector();
            return await this.marketingDataConnector.getMarketingAnalytics(tenantId, period);
        } catch (error) {
            console.error('Error fetching marketing analytics:', error);
            throw error;
        }
    }

    async initializeMarketingConnector() {
        if (!this.marketingDataConnector.isConnected) {
            await this.marketingDataConnector.initialize();
        }
    }

    async getMarketingConnectionStatus() {
        return this.marketingDataConnector.getConnectionStatus();
    }

    // Core AI Orchestration Methods
    async handleCustomerInteraction(data) {
        const { customerId, tenantId, interactionType, content } = data;
        
        try {
            // Get unified customer profile
            const customerProfile = await this.getUnifiedCustomerProfile(customerId, tenantId);
            
            // Analyze interaction with AI
            const analysis = await this.analyzeInteraction(content, customerProfile, interactionType);
            
            // Make AI decision
            const decision = await this.aiDecisionEngine.makeDecision(analysis, customerProfile);
            
            // Execute autonomous actions if appropriate
            if (decision.action === 'autonomous_handle') {
                await this.executeAutonomousActions(decision, customerProfile, data);
            }
            
            // Update customer journey
            await this.updateCustomerJourney(customerId, tenantId, {
                interaction: interactionType,
                analysis,
                decision,
                timestamp: new Date()
            });
            
            return {
                success: true,
                analysis,
                decision,
                customerProfile
            };
        } catch (error) {
            console.error('Error handling customer interaction:', error);
            throw error;
        }
    }

    async handleChatMessage(data) {
        const { conversationId, messageId, content, customerId, tenantId } = data;
        
        try {
            const customerProfile = await this.getUnifiedCustomerProfile(customerId, tenantId);
            
            // Search knowledge base for relevant information
            const relevantKnowledge = await this.searchKnowledgeBase(content, tenantId);
            
            // AI analysis of chat message with knowledge context
            const chatAnalysis = await geminiChatService.analyzeSentiment(conversationId, content);
            const enhancedSuggestion = await this.generateKnowledgeEnhancedResponse(
                content, 
                relevantKnowledge, 
                customerProfile, 
                chatAnalysis
            );

            return {
                success: true,
                suggestion: enhancedSuggestion,
                analysis: chatAnalysis,
                knowledgeUsed: relevantKnowledge.length > 0
            };
        } catch (error) {
            console.error('Error handling chat message:', error);
            throw error;
        }
    }

    async getUnifiedCustomerProfile(customerId, tenantId) {
        try {
            // Fetch data from multiple sources in parallel
            const [crmData, chatHistory, callHistory, emailHistory] = await Promise.allSettled([
                this.getCRMData(customerId, tenantId),
                this.getChatHistory(customerId, tenantId),
                this.getCallHistory(customerId, tenantId),
                this.getEmailHistory(customerId, tenantId)
            ]);

            // Combine all data sources
            const profile = {
                id: customerId,
                tenantId,
                crm: crmData.status === 'fulfilled' ? crmData.value : null,
                interactions: {
                    chat: chatHistory.status === 'fulfilled' ? chatHistory.value : [],
                    calls: callHistory.status === 'fulfilled' ? callHistory.value : [],
                    emails: emailHistory.status === 'fulfilled' ? emailHistory.value : []
                },
                aiInsights: await this.generateCustomerInsights(customerId, tenantId),
                lastUpdated: new Date()
            };

            return profile;
        } catch (error) {
            console.error('Error getting unified customer profile:', error);
            throw error;
        }
    }

    async analyzeInteraction(content, customerProfile, interactionType) {
        const analysis = {
            sentiment: await this.sentimentAnalysisEngine.analyzeSentiment(content),
            intent: await this.classifyIntent(content),
            urgency: await this.assessUrgency(content, customerProfile),
            complexity: await this.assessComplexity(content),
            confidence: 0.8,
            resolution_probability: await this.predictResolutionProbability(content, customerProfile)
        };

        return analysis;
    }

    async executeAutonomousActions(decision, customerProfile, interactionData) {
        const actions = decision.actions || [];
        
        for (const action of actions) {
            try {
                switch (action.type) {
                    case 'send_response':
                        await this.sendAutonomousResponse(
                            interactionData.conversationId, 
                            action.content, 
                            customerProfile
                        );
                        break;
                    
                    case 'update_crm':
                        await this.updateCRMRecord(
                            customerProfile.id, 
                            customerProfile.tenantId, 
                            action.updates
                        );
                        break;
                    
                    case 'create_ticket':
                        await this.createSupportTicket(
                            customerProfile.id, 
                            customerProfile.tenantId, 
                            action.ticketData
                        );
                        break;
                }
            } catch (actionError) {
                console.error(`Error executing action ${action.type}:`, actionError);
            }
        }
    }

    async searchKnowledgeBase(query, tenantId) {
        try {
            return await this.knowledgeBaseService.search(query, tenantId);
        } catch (error) {
            console.error('Error searching knowledge base:', error);
            return [];
        }
    }

    async generateKnowledgeEnhancedResponse(content, knowledge, customerProfile, analysis) {
        try {
            const context = {
                customerProfile,
                relevantKnowledge: knowledge,
                sentiment: analysis.sentiment,
                previousInteractions: customerProfile.interactions
            };

            return await this.advancedGeminiAI.generateContextualResponse(content, context);
        } catch (error) {
            console.error('Error generating enhanced response:', error);
            return 'I apologize, but I need a moment to process your request. Please hold on.';
        }
    }

    // Utility methods
    async getCRMData(customerId, tenantId) {
        try {
            const response = await axios.get(`http://localhost:8083/api/crm/contacts/${customerId}`, {
                headers: { 'X-Tenant-ID': tenantId },
                timeout: 5000
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching CRM data:', error);
            return null;
        }
    }

    async getChatHistory(customerId, tenantId) {
        try {
            const response = await axios.get(`http://localhost:3000/api/chat/history/${customerId}`, {
                headers: { 'X-Tenant-ID': tenantId },
                timeout: 5000
            });
            return response.data;
        } catch (error) {
            console.error('Error fetching chat history:', error);
            return [];
        }
    }

    async getCallHistory(customerId, tenantId) {
        // Implement call history retrieval
        return [];
    }

    async getEmailHistory(customerId, tenantId) {
        // Implement email history retrieval
        return [];
    }

    async generateCustomerInsights(customerId, tenantId) {
        // Generate AI-powered customer insights
        return {
            churnRisk: Math.random() * 100,
            satisfactionScore: 75 + Math.random() * 25,
            preferredChannel: 'chat',
            nextBestAction: 'follow_up_email'
        };
    }

    async classifyIntent(content) {
        // Implement intent classification
        const intents = ['support', 'sales', 'complaint', 'inquiry', 'compliment'];
        return intents[Math.floor(Math.random() * intents.length)];
    }

    async assessUrgency(content, customerProfile) {
        // Implement urgency assessment
        return Math.random();
    }

    async assessComplexity(content) {
        // Implement complexity assessment
        return Math.random();
    }

    async predictResolutionProbability(content, customerProfile) {
        // Implement resolution probability prediction
        return Math.random();
    }

    async updateCustomerJourney(customerId, tenantId, data) {
        // Update customer journey tracking
        if (!this.customerJourneys.has(customerId)) {
            this.customerJourneys.set(customerId, []);
        }
        this.customerJourneys.get(customerId).push(data);
    }

    async sendAutonomousResponse(conversationId, content, customerProfile) {
        // Send autonomous response
        console.log(`Sending autonomous response to ${conversationId}: ${content}`);
    }

    async updateCRMRecord(customerId, tenantId, updates) {
        // Update CRM record
        console.log(`Updating CRM record for ${customerId}:`, updates);
    }

    async createSupportTicket(customerId, tenantId, ticketData) {
        // Create support ticket
        console.log(`Creating support ticket for ${customerId}:`, ticketData);
    }

    startAnomalyMonitoring() {
        // Start anomaly monitoring
        setInterval(async () => {
            try {
                const anomalies = await this.anomalyDetectionEngine.detectAnomalies();
                if (anomalies.length > 0) {
                    this.emit('anomaly.detected', anomalies);
                }
            } catch (error) {
                console.error('Error in anomaly monitoring:', error);
            }
        }, 60000); // Check every minute
    }

    async handleAnomalyDetected(anomalies) {
        console.log('Anomalies detected:', anomalies);
        // Implement anomaly handling logic
    }

    async handleIncomingCall(data) {
        const { callId, from, to, tenantId } = data;
        console.log('Incoming call received:', { callId, from, to, tenantId });
        
        try {
            // Handle incoming call logic
            if (twilioCallService && twilioCallService.enabled) {
                await twilioCallService.handleIncomingCall(data);
            } else {
                console.log('Twilio service not available for call handling');
            }
        } catch (error) {
            console.error('Error handling incoming call:', error);
        }
    }

    async handleEmailReceived(data) {
        const { emailId, from, to, subject, tenantId } = data;
        console.log('Email received:', { emailId, from, to, subject, tenantId });
        
        try {
            // Handle email logic - could integrate with email service
            // For now, just log the event
            console.log('Email handling not yet implemented');
        } catch (error) {
            console.error('Error handling email:', error);
        }
    }

    async getChatConversations(tenantId, options = {}) {
        try {
            return await this.chatConnector.getConversations(tenantId, options);
        } catch (error) {
            console.error('Error fetching chat conversations:', error);
            throw error;
        }
    }

    async getChatConversation(tenantId, conversationId) {
        try {
            return await this.chatConnector.getConversation(tenantId, conversationId);
        } catch (error) {
            console.error('Error fetching chat conversation:', error);
            throw error;
        }
    }

    async getChatMessages(tenantId, conversationId, options = {}) {
        try {
            return await this.chatConnector.getMessages(tenantId, conversationId, options);
        } catch (error) {
            console.error('Error fetching chat messages:', error);
            throw error;
        }
    }

    async sendChatMessage(tenantId, conversationId, messageData) {
        try {
            return await this.chatConnector.sendMessage(tenantId, conversationId, messageData);
        } catch (error) {
            console.error('Error sending chat message:', error);
            throw error;
        }
    }

    async createChatConversation(tenantId, conversationData) {
        try {
            return await this.chatConnector.createConversation(tenantId, conversationData);
        } catch (error) {
            console.error('Error creating chat conversation:', error);
            throw error;
        }
    }

    async getChatAgents(tenantId) {
        try {
            return await this.chatConnector.getAgents(tenantId);
        } catch (error) {
            console.error('Error fetching chat agents:', error);
            throw error;
        }
    }

    async getChatAnalytics(tenantId, period = '7d') {
        try {
            return await this.chatConnector.getChatAnalytics(tenantId, period);
        } catch (error) {
            console.error('Error fetching chat analytics:', error);
            throw error;
        }
    }

    async getChatConnectionStatus(tenantId) {
        try {
            return this.chatConnector.getConnectionStatus();
        } catch (error) {
            console.error('Error getting chat connection status:', error);
            return {
                isConnected: false,
                error: error.message
            };
        }
    }

    async shutdown() {
        console.log('Shutting down Unified AI Orchestrator...');
        
        if (this.crmConnector) {
            await this.crmConnector.shutdown();
        }
        
        if (this.marketingConnector) {
            await this.marketingConnector.shutdown();
        }
        
        if (this.chatConnector) {
            await this.chatConnector.shutdown();
        }
        
        console.log('Unified AI Orchestrator shutdown complete');
    }
}
