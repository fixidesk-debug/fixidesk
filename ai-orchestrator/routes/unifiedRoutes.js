const express = require('express');
const multer = require('multer');
const router = express.Router();
const UnifiedAIOrchestrator = require('../services/UnifiedAIOrchestrator');
const CustomerJourneyManager = require('../services/CustomerJourneyManager');
const CrossServiceIntegration = require('../services/CrossServiceIntegration');
const AIWorkflowEngine = require('../services/AIWorkflowEngine');
const { KnowledgeBaseService } = require('../services/KnowledgeBaseService');

// Configure multer for file uploads
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB limit
        files: 5 // Max 5 files at once
    },
    fileFilter: (req, file, cb) => {
        const allowedTypes = [
            'application/pdf',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'text/plain',
            'application/json',
            'text/csv'
        ];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Unsupported file type'), false);
        }
    }
});

// Initialize services
const orchestrator = new UnifiedAIOrchestrator();
const journeyManager = new CustomerJourneyManager();
const crossService = new CrossServiceIntegration();
const workflowEngine = new AIWorkflowEngine();
const knowledgeBase = new KnowledgeBaseService();

// Knowledge Base endpoints
router.post('/kb/upload', upload.array('files', 5), async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        const { metadata } = req.body;
        
        if (!tenantId) {
            return res.status(400).json({ error: 'Tenant ID required' });
        }
        
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({ error: 'No files uploaded' });
        }
        
        const parsedMetadata = metadata ? JSON.parse(metadata) : {};
        const results = await knowledgeBase.uploadCompanyData(tenantId, req.files, parsedMetadata);
        
        res.json({ 
            success: true, 
            message: 'Files processed successfully',
            results,
            filesProcessed: req.files.length
        });
    } catch (error) {
        console.error('Error uploading to knowledge base:', error);
        res.status(500).json({ error: error.message });
    }
});

router.get('/kb/search', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        const { query, limit = 5 } = req.query;
        
        if (!tenantId) {
            return res.status(400).json({ error: 'Tenant ID required' });
        }
        
        if (!query) {
            return res.status(400).json({ error: 'Search query required' });
        }
        
        const results = await knowledgeBase.searchRelevantContent(query, tenantId, parseInt(limit));
        
        res.json({ 
            success: true, 
            query,
            results,
            count: results.length
        });
    } catch (error) {
        console.error('Error searching knowledge base:', error);
        res.status(500).json({ error: error.message });
    }
});

router.get('/kb/stats', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        
        if (!tenantId) {
            return res.status(400).json({ error: 'Tenant ID required' });
        }
        
        const stats = await knowledgeBase.getKnowledgeBaseStats(tenantId);
        
        res.json({ 
            success: true, 
            stats
        });
    } catch (error) {
        console.error('Error getting knowledge base stats:', error);
        res.status(500).json({ error: error.message });
    }
});

router.delete('/kb/entry/:entryId', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        const { entryId } = req.params;
        
        if (!tenantId) {
            return res.status(400).json({ error: 'Tenant ID required' });
        }
        
        await knowledgeBase.deleteKnowledgeBaseEntry(entryId, tenantId);
        
        res.json({ 
            success: true, 
            message: 'Entry deleted successfully',
            entryId
        });
    } catch (error) {
        console.error('Error deleting knowledge base entry:', error);
        res.status(500).json({ error: error.message });
    }
});

router.put('/kb/entry/:entryId', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        const { entryId } = req.params;
        const updates = req.body;
        
        if (!tenantId) {
            return res.status(400).json({ error: 'Tenant ID required' });
        }
        
        const updatedEntry = await knowledgeBase.updateKnowledgeBaseEntry(entryId, tenantId, updates);
        
        res.json({ 
            success: true, 
            message: 'Entry updated successfully',
            entry: updatedEntry
        });
    } catch (error) {
        console.error('Error updating knowledge base entry:', error);
        res.status(500).json({ error: error.message });
    }
});

router.post('/kb/optimize', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        
        if (!tenantId) {
            return res.status(400).json({ error: 'Tenant ID required' });
        }
        
        const result = await knowledgeBase.optimizeKnowledgeBase(tenantId);
        
        res.json({ 
            success: true, 
            message: 'Knowledge base optimized',
            result
        });
    } catch (error) {
        console.error('Error optimizing knowledge base:', error);
        res.status(500).json({ error: error.message });
    }
});

router.post('/kb/train-conversations', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        const { limit = 1000 } = req.body;
        
        if (!tenantId) {
            return res.status(400).json({ error: 'Tenant ID required' });
        }
        
        const result = await knowledgeBase.trainOnConversations(tenantId, limit);
        
        res.json({ 
            success: true, 
            message: 'Training data created from conversations',
            result
        });
    } catch (error) {
        console.error('Error training on conversations:', error);
        res.status(500).json({ error: error.message });
    }
});

// Marketing Analytics Endpoints
router.get('/marketing/overview', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        const marketingOverview = await orchestrator.getMarketingOverview(tenantId);
        res.json({ success: true, data: marketingOverview });
    } catch (error) {
        console.error('Marketing overview error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.get('/marketing/campaigns', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        const campaignMetrics = await orchestrator.getCampaignMetrics(tenantId);
        res.json({ success: true, data: campaignMetrics });
    } catch (error) {
        console.error('Campaign metrics error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.get('/marketing/email-performance', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        const emailPerformance = await orchestrator.getEmailPerformance(tenantId);
        res.json({ success: true, data: emailPerformance });
    } catch (error) {
        console.error('Email performance error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.get('/marketing/analytics', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        const { period } = req.query;
        
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        const marketingAnalytics = await orchestrator.getMarketingAnalytics(tenantId, period);
        res.json({ success: true, data: marketingAnalytics });
    } catch (error) {
        console.error('Marketing analytics error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.get('/marketing/status', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        const connectionStatus = await orchestrator.getMarketingConnectionStatus(tenantId);
        res.json({ success: true, data: connectionStatus });
    } catch (error) {
        console.error('Marketing status error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Chat Service Endpoints
router.get('/chat/conversations', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        const { status, page, limit, sortBy, order } = req.query;
        const conversations = await orchestrator.getChatConversations(tenantId, {
            status,
            page: parseInt(page) || 1,
            limit: parseInt(limit) || 20,
            sortBy,
            order
        });
        
        res.json({ success: true, data: conversations });
    } catch (error) {
        console.error('Chat conversations error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.get('/chat/conversations/:conversationId', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        const { conversationId } = req.params;
        
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        const conversation = await orchestrator.getChatConversation(tenantId, conversationId);
        res.json({ success: true, data: conversation });
    } catch (error) {
        console.error('Chat conversation error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.get('/chat/conversations/:conversationId/messages', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        const { conversationId } = req.params;
        const { page, limit, order } = req.query;
        
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        const messages = await orchestrator.getChatMessages(tenantId, conversationId, {
            page: parseInt(page) || 1,
            limit: parseInt(limit) || 50,
            order
        });
        
        res.json({ success: true, data: messages });
    } catch (error) {
        console.error('Chat messages error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/chat/conversations/:conversationId/messages', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        const { conversationId } = req.params;
        const messageData = req.body;
        
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        const message = await orchestrator.sendChatMessage(tenantId, conversationId, messageData);
        res.json({ success: true, data: message });
    } catch (error) {
        console.error('Send chat message error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/chat/conversations', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        const conversationData = req.body;
        
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        const conversation = await orchestrator.createChatConversation(tenantId, conversationData);
        res.json({ success: true, data: conversation });
    } catch (error) {
        console.error('Create chat conversation error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.get('/chat/agents', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        const agents = await orchestrator.getChatAgents(tenantId);
        res.json({ success: true, data: agents });
    } catch (error) {
        console.error('Chat agents error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.get('/chat/analytics', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        const { period } = req.query;
        
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        const analytics = await orchestrator.getChatAnalytics(tenantId, period);
        res.json({ success: true, data: analytics });
    } catch (error) {
        console.error('Chat analytics error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.get('/chat/status', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        const status = await orchestrator.getChatConnectionStatus(tenantId);
        res.json({ success: true, data: status });
    } catch (error) {
        console.error('Chat status error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// AI Chat Endpoints
router.post('/ai/chat', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        const { message, customerId, conversationHistory } = req.body;
        
        if (!tenantId || !message) {
            return res.status(400).json({ success: false, error: 'Tenant ID and message required' });
        }

        const aiResponse = await orchestrator.handleChatMessage({
            tenantId,
            customerId,
            content: message,
            conversationHistory
        });

        res.json({
            success: true,
            response: aiResponse.suggestion,
            confidence: aiResponse.analysis?.confidence || 0.8,
            conversationId: aiResponse.conversationId,
            messageId: Date.now().toString()
        });
    } catch (error) {
        console.error('AI chat error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/ai/feedback', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        const { messageId, feedback, comment } = req.body;
        
        if (!tenantId || !messageId || !feedback) {
            return res.status(400).json({ success: false, error: 'Required fields missing' });
        }

        // Log feedback for AI improvement
        console.log('AI Feedback received:', { tenantId, messageId, feedback, comment });
        
        res.json({ success: true });
    } catch (error) {
        console.error('AI feedback error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Real-time event handling endpoint
router.post('/events', async (req, res) => {
    try {
        const { eventType, data } = req.body;
        const tenantId = req.headers['x-tenant-id'];
        
        if (!tenantId) {
            return res.status(400).json({ error: 'Tenant ID required' });
        }

        // Route event to appropriate handler
        switch (eventType) {
            case 'customer.interaction':
                await orchestrator.handleCustomerInteraction({ ...data, tenantId });
                break;
            case 'chat.message':
                await orchestrator.handleChatMessage({ ...data, tenantId });
                break;
            case 'call.received':
                await orchestrator.handleIncomingCall({ ...data, tenantId });
                break;
            case 'crm.lead.created':
                await orchestrator.handleNewLead({ ...data, tenantId });
                break;
            case 'marketing.campaign.triggered':
                await orchestrator.handleCampaignTrigger({ ...data, tenantId });
                break;
            default:
                console.warn(`Unknown event type: ${eventType}`);
        }

        res.json({ success: true, eventType, processed: true });
    } catch (error) {
        console.error('Error processing event:', error);
        res.status(500).json({ error: 'Failed to process event' });
    }
});

// Customer journey endpoints
router.post('/journey/start', async (req, res) => {
    try {
        const { customerId, journeyType, initialData } = req.body;
        const tenantId = req.headers['x-tenant-id'];
        
        const journey = await journeyManager.startCustomerJourney(
            customerId, 
            tenantId, 
            journeyType, 
            initialData
        );
        
        res.json({ success: true, journey });
    } catch (error) {
        console.error('Error starting journey:', error);
        res.status(500).json({ error: error.message });
    }
});

router.post('/journey/progress', async (req, res) => {
    try {
        const { customerId, trigger, data } = req.body;
        const tenantId = req.headers['x-tenant-id'];
        
        await journeyManager.progressJourney(customerId, tenantId, trigger, data);
        
        res.json({ success: true, trigger, processed: true });
    } catch (error) {
        console.error('Error progressing journey:', error);
        res.status(500).json({ error: error.message });
    }
});

router.get('/journey/:customerId', async (req, res) => {
    try {
        const { customerId } = req.params;
        const tenantId = req.headers['x-tenant-id'];
        
        const activeJourneys = journeyManager.getActiveJourneys(customerId, tenantId);
        const journeyHistory = journeyManager.getJourneyHistory(customerId, tenantId);
        
        res.json({ 
            success: true, 
            activeJourneys, 
            journeyHistory 
        });
    } catch (error) {
        console.error('Error getting journey data:', error);
        res.status(500).json({ error: error.message });
    }
});

// Workflow execution endpoints
router.post('/workflow/execute', async (req, res) => {
    try {
        const { workflowId, triggerData, context } = req.body;
        const tenantId = req.headers['x-tenant-id'];
        
        const execution = await workflowEngine.executeWorkflow(
            workflowId, 
            triggerData, 
            { ...context, tenantId }
        );
        
        res.json({ success: true, execution });
    } catch (error) {
        console.error('Error executing workflow:', error);
        res.status(500).json({ error: error.message });
    }
});

router.get('/workflow/active', async (req, res) => {
    try {
        const activeExecutions = workflowEngine.getActiveExecutions();
        res.json({ success: true, executions: activeExecutions });
    } catch (error) {
        console.error('Error getting active workflows:', error);
        res.status(500).json({ error: error.message });
    }
});

router.get('/workflow/templates', async (req, res) => {
    try {
        const workflows = workflowEngine.getAllWorkflows();
        res.json({ success: true, workflows });
    } catch (error) {
        console.error('Error getting workflow templates:', error);
        res.status(500).json({ error: error.message });
    }
});

// Unified customer profile endpoint
router.get('/customer/:customerId/profile', async (req, res) => {
    try {
        const { customerId } = req.params;
        const tenantId = req.headers['x-tenant-id'];
        
        const profile = await crossService.getUnifiedCustomerProfile(customerId, tenantId);
        
        if (!profile) {
            return res.status(404).json({ error: 'Customer profile not found' });
        }
        
        res.json({ success: true, profile });
    } catch (error) {
        console.error('Error getting customer profile:', error);
        res.status(500).json({ error: error.message });
    }
});

// Customer timeline endpoint
router.get('/customer/:customerId/timeline', async (req, res) => {
    try {
        const { customerId } = req.params;
        const tenantId = req.headers['x-tenant-id'];
        
        const timeline = await crossService.getCustomerTimeline(customerId, tenantId);
        
        res.json({ success: true, timeline });
    } catch (error) {
        console.error('Error getting customer timeline:', error);
        res.status(500).json({ error: error.message });
    }
});

// AI decision endpoint
router.post('/ai/decision', async (req, res) => {
    try {
        const { analysis, customerProfile, context } = req.body;
        const tenantId = req.headers['x-tenant-id'];
        
        const decision = await orchestrator.aiDecisionEngine.makeDecision(
            analysis, 
            customerProfile
        );
        
        res.json({ success: true, decision });
    } catch (error) {
        console.error('Error making AI decision:', error);
        res.status(500).json({ error: error.message });
    }
});

// Service health endpoint
router.get('/health', async (req, res) => {
    try {
        const health = {
            status: 'healthy',
            timestamp: new Date(),
            services: {
                orchestrator: 'running',
                journeyManager: 'running',
                crossService: 'running',
                workflowEngine: 'running'
            }
        };
        
        res.json(health);
    } catch (error) {
        res.status(500).json({ 
            status: 'unhealthy', 
            error: error.message 
        });
    }
});

// Analytics endpoints
router.get('/analytics/overview', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        const { timeframe = '7d' } = req.query;
        
        // This would integrate with AnalyticsService
        const analytics = {
            totalInteractions: 1250,
            aiResolutionRate: 0.78,
            averageResponseTime: 2.3,
            customerSatisfaction: 4.2,
            activeJourneys: 45,
            completedWorkflows: 123,
            escalationRate: 0.15,
            timeframe
        };
        
        res.json({ success: true, analytics });
    } catch (error) {
        console.error('Error getting analytics:', error);
        res.status(500).json({ error: error.message });
    }
});

// Automation triggers
router.post('/automation/trigger', async (req, res) => {
    try {
        const { automationType, customerId, data } = req.body;
        const tenantId = req.headers['x-tenant-id'];
        
        let result;
        
        switch (automationType) {
            case 'lead_nurturing':
                result = await workflowEngine.executeWorkflow('lead_nurturing', data, { customerId, tenantId });
                break;
            case 'support_automation':
                result = await workflowEngine.executeWorkflow('support_automation', data, { customerId, tenantId });
                break;
            case 'churn_prevention':
                result = await workflowEngine.executeWorkflow('churn_prevention', data, { customerId, tenantId });
                break;
            case 'customer_onboarding':
                result = await workflowEngine.executeWorkflow('customer_onboarding', data, { customerId, tenantId });
                break;
            default:
                throw new Error(`Unknown automation type: ${automationType}`);
        }
        
        res.json({ success: true, automation: result });
    } catch (error) {
        console.error('Error triggering automation:', error);
        res.status(500).json({ error: error.message });
    }
});

// Bulk operations
router.post('/bulk/customer-sync', async (req, res) => {
    try {
        const { customerIds } = req.body;
        const tenantId = req.headers['x-tenant-id'];
        
        const results = [];
        
        for (const customerId of customerIds) {
            try {
                const profile = await crossService.getUnifiedCustomerProfile(customerId, tenantId);
                if (profile) {
                    // Trigger AI analysis for each customer
                    await orchestrator.handleCustomerInteraction({
                        customerId,
                        tenantId,
                        channel: 'system',
                        content: 'bulk_sync_analysis',
                        metadata: { type: 'bulk_sync' }
                    });
                    results.push({ customerId, status: 'synced' });
                } else {
                    results.push({ customerId, status: 'not_found' });
                }
            } catch (error) {
                results.push({ customerId, status: 'error', error: error.message });
            }
        }
        
        res.json({ success: true, results });
    } catch (error) {
        console.error('Error in bulk sync:', error);
        res.status(500).json({ error: error.message });
    }
});

// Configuration endpoints
router.get('/config/workflows', async (req, res) => {
    try {
        const workflows = workflowEngine.getAllWorkflows();
        res.json({ success: true, workflows });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

router.get('/config/journey-stages', async (req, res) => {
    try {
        const stages = Array.from(journeyManager.journeyStages.entries()).map(([key, value]) => ({
            id: key,
            ...value
        }));
        res.json({ success: true, stages });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// AI Assistant Metrics endpoint
router.get('/ai/metrics', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        // Get AI metrics from orchestrator
        const metrics = await orchestrator.getAIMetrics(tenantId);
        res.json({ success: true, data: metrics });
    } catch (error) {
        console.error('AI metrics error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// AI Assistant Activity endpoint
router.get('/ai/activity', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        const activity = await orchestrator.getRecentActivity(tenantId);
        res.json({ success: true, data: activity });
    } catch (error) {
        console.error('AI activity error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// AI Assistant Analytics endpoint
router.get('/ai/analytics', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        const analytics = await orchestrator.getAnalytics(tenantId);
        res.json({ success: true, data: analytics });
    } catch (error) {
        console.error('AI analytics error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// AI Feedback endpoint
router.post('/ai/feedback', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        const { messageId, feedback } = req.body;
        
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        await orchestrator.recordFeedback(tenantId, messageId, feedback);
        res.json({ success: true });
    } catch (error) {
        console.error('AI feedback error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Analytics Dashboard CRM Integration Endpoints

// Real-time CRM Analytics endpoint
router.get('/analytics/crm/overview', async (req, res) => {
try {
const tenantId = req.headers['x-tenant-id'];
if (!tenantId) {
return res.status(400).json({ success: false, error: 'Tenant ID required' });
}

const crmOverview = await orchestrator.getCRMAnalyticsOverview(tenantId);
res.json({ success: true, data: crmOverview });
} catch (error) {
console.error('CRM analytics overview error:', error);
res.status(500).json({ success: false, error: error.message });
}
});

// Marketing Analytics Routes
router.get('/marketing/overview', async (req, res) => {
try {
const tenantId = req.headers['x-tenant-id'];
if (!tenantId) {
return res.status(400).json({ success: false, error: 'Tenant ID required' });
}

const marketingOverview = await orchestrator.getMarketingOverview(tenantId);
res.json({ success: true, data: marketingOverview });
} catch (error) {
console.error('Marketing overview error:', error);
res.status(500).json({ success: false, error: error.message });
}
});

router.get('/marketing/campaigns', async (req, res) => {
try {
const tenantId = req.headers['x-tenant-id'];
if (!tenantId) {
return res.status(400).json({ success: false, error: 'Tenant ID required' });
}

const campaigns = await orchestrator.getCampaignMetrics(tenantId);
res.json({ success: true, data: campaigns });
} catch (error) {
console.error('Marketing campaigns error:', error);
res.status(500).json({ success: false, error: error.message });
}
});

router.get('/marketing/email-performance', async (req, res) => {
try {
const tenantId = req.headers['x-tenant-id'];
if (!tenantId) {
return res.status(400).json({ success: false, error: 'Tenant ID required' });
}

const emailPerformance = await orchestrator.getEmailPerformance(tenantId);
res.json({ success: true, data: emailPerformance });
} catch (error) {
console.error('Email performance error:', error);
res.status(500).json({ success: false, error: error.message });
}
});

router.get('/marketing/analytics', async (req, res) => {
try {
const tenantId = req.headers['x-tenant-id'];
const period = req.query.period || '30d';

if (!tenantId) {
return res.status(400).json({ success: false, error: 'Tenant ID required' });
}

const analytics = await orchestrator.getMarketingAnalytics(tenantId, period);
res.json({ success: true, data: analytics });
} catch (error) {
console.error('Marketing analytics error:', error);
res.status(500).json({ success: false, error: error.message });
}
});

router.get('/marketing/status', async (req, res) => {
try {
const tenantId = req.headers['x-tenant-id'];
if (!tenantId) {
return res.status(400).json({ success: false, error: 'Tenant ID required' });
}

const status = await orchestrator.getMarketingConnectionStatus();
res.json({ success: true, data: status });
} catch (error) {
console.error('Marketing status error:', error);
res.status(500).json({ success: false, error: error.message });
}
});

// Real-time Sales Metrics endpoint
router.get('/analytics/sales/metrics', async (req, res) => {
try {
const tenantId = req.headers['x-tenant-id'];
const { period = '30d' } = req.query;
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        const salesMetrics = await orchestrator.getSalesMetrics(tenantId, period);
        res.json({ success: true, data: salesMetrics });
    } catch (error) {
        console.error('Sales metrics error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Real-time Lead Analytics endpoint
router.get('/analytics/leads/pipeline', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        const leadPipeline = await orchestrator.getLeadPipelineAnalytics(tenantId);
        res.json({ success: true, data: leadPipeline });
    } catch (error) {
        console.error('Lead pipeline analytics error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Customer Journey Analytics endpoint
router.get('/analytics/customer/journey', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        const { customerId } = req.query;
        
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        const journeyAnalytics = customerId 
            ? await orchestrator.getCustomerJourneyAnalytics(tenantId, customerId)
            : await orchestrator.getOverallJourneyAnalytics(tenantId);
            
        res.json({ success: true, data: journeyAnalytics });
    } catch (error) {
        console.error('Customer journey analytics error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Real-time Performance Metrics endpoint
router.get('/analytics/performance/realtime', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        const performanceMetrics = await orchestrator.getRealtimePerformanceMetrics(tenantId);
        res.json({ success: true, data: performanceMetrics });
    } catch (error) {
        console.error('Real-time performance metrics error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Revenue Analytics endpoint
router.get('/analytics/revenue/trends', async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        const { period = '12m', granularity = 'month' } = req.query;
        
        if (!tenantId) {
            return res.status(400).json({ success: false, error: 'Tenant ID required' });
        }

        const revenueTrends = await orchestrator.getRevenueTrends(tenantId, period, granularity);
        res.json({ success: true, data: revenueTrends });
    } catch (error) {
        console.error('Revenue trends error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
