const AdvancedGeminiAI = require('./AdvancedGeminiAI');
const CustomerJourneyOrchestrator = require('./CustomerJourneyOrchestrator');
const RealTimeDecisionEngine = require('./RealTimeDecisionEngine');
const CrossChannelOrchestrator = require('./CrossChannelOrchestrator');
const NextBestActionEngine = require('./NextBestActionEngine');
const SentimentAnalysisEngine = require('./SentimentAnalysisEngine');
const PredictiveAnalyticsEngine = require('./PredictiveAnalyticsEngine');
const LeadScoringEngine = require('./LeadScoringEngine');

class MasterAIOrchestrator {
    constructor(geminiApiKey) {
        this.geminiApiKey = geminiApiKey;
        
        // Initialize all orchestrator components
        this.geminiAI = new AdvancedGeminiAI(geminiApiKey);
        this.journeyOrchestrator = new CustomerJourneyOrchestrator(geminiApiKey);
        this.decisionEngine = new RealTimeDecisionEngine(geminiApiKey);
        this.crossChannelOrchestrator = new CrossChannelOrchestrator(geminiApiKey);
        this.nextBestActionEngine = new NextBestActionEngine(geminiApiKey);
        this.sentimentEngine = new SentimentAnalysisEngine(geminiApiKey);
        this.predictiveEngine = new PredictiveAnalyticsEngine(geminiApiKey);
        this.leadScoringEngine = new LeadScoringEngine(geminiApiKey);
        
        // Master orchestration state
        this.orchestrationState = {
            activeCustomers: new Map(),
            globalMetrics: {
                totalInteractions: 0,
                successfulOrchestrations: 0,
                averageResponseTime: 0,
                customerSatisfactionScore: 0,
                automationRate: 0
            },
            systemHealth: {
                components: {},
                overallHealth: 'healthy',
                lastHealthCheck: new Date()
            }
        };
        
        // Initialize system
        this.initializeSystem();
    }

    async initializeSystem() {
        console.log('🚀 Initializing Master AI Orchestrator...');
        
        // Set up cross-component event handling
        this.setupEventHandling();
        
        // Register channel handlers
        this.registerChannelHandlers();
        
        // Start monitoring
        this.startSystemMonitoring();
        
        // Perform initial health check
        await this.performHealthCheck();
        
        console.log('✅ Master AI Orchestrator initialized successfully');
    }

    async orchestrateCustomerExperience(customerId, event) {
        try {
            console.log(`🎯 Orchestrating experience for customer ${customerId}`);
            
            // Step 1: Real-time decision making
            const decision = await this.decisionEngine.processEvent({
                ...event,
                customerId,
                timestamp: new Date()
            });
            
            // Step 2: Cross-channel orchestration
            const crossChannelResponse = await this.crossChannelOrchestrator.orchestrateCustomerInteraction(
                customerId, 
                {
                    ...event,
                    decision
                }
            );
            
            // Step 3: Journey orchestration
            const journeyOrchestration = await this.journeyOrchestrator.orchestrateCustomerJourney(
                customerId,
                {
                    customerProfile: crossChannelResponse.unifiedContext?.profile,
                    currentInteraction: event,
                    decision,
                    crossChannelContext: crossChannelResponse
                }
            );
            
            // Step 4: Synthesize complete orchestration
            const masterOrchestration = await this.synthesizeMasterOrchestration(
                decision,
                crossChannelResponse,
                journeyOrchestration,
                customerId
            );
            
            // Step 5: Execute orchestrated experience
            const executionResults = await this.executeMasterOrchestration(masterOrchestration);
            
            // Step 6: Update global state and metrics
            await this.updateGlobalState(customerId, masterOrchestration, executionResults);
            
            return {
                customerId,
                orchestration: masterOrchestration,
                execution: executionResults,
                metrics: this.getCustomerMetrics(customerId),
                timestamp: new Date()
            };
            
        } catch (error) {
            console.error('❌ Error in master orchestration:', error);
            return this.handleOrchestrationError(customerId, event, error);
        }
    }

    async synthesizeMasterOrchestration(decision, crossChannelResponse, journeyOrchestration, customerId) {
        const synthesis = {
            customerId,
            priority: this.determineMasterPriority(decision, crossChannelResponse, journeyOrchestration),
            strategy: await this.developMasterStrategy(decision, crossChannelResponse, journeyOrchestration),
            execution: {
                immediate: [],
                scheduled: [],
                conditional: []
            },
            monitoring: {
                metrics: [],
                alerts: [],
                checkpoints: []
            },
            optimization: {
                learnings: [],
                adjustments: [],
                predictions: []
            }
        };
        
        // Synthesize immediate actions
        synthesis.execution.immediate = this.synthesizeImmediateActions(
            decision,
            crossChannelResponse,
            journeyOrchestration
        );
        
        // Plan scheduled actions
        synthesis.execution.scheduled = this.planScheduledActions(
            journeyOrchestration,
            crossChannelResponse
        );
        
        // Define conditional actions
        synthesis.execution.conditional = this.defineConditionalActions(
            decision,
            journeyOrchestration
        );
        
        // Set up comprehensive monitoring
        synthesis.monitoring = this.setupComprehensiveMonitoring(
            synthesis,
            decision,
            crossChannelResponse,
            journeyOrchestration
        );
        
        // Generate optimization insights
        synthesis.optimization = await this.generateOptimizationInsights(
            synthesis,
            customerId
        );
        
        return synthesis;
    }

    async executeMasterOrchestration(orchestration) {
        const results = {
            immediate: [],
            scheduled: [],
            conditional: [],
            monitoring: null,
            optimization: null,
            success: false,
            errors: []
        };
        
        try {
            // Execute immediate actions
            if (orchestration.execution.immediate.length > 0) {
                results.immediate = await this.executeImmediateActions(orchestration.execution.immediate);
            }
            
            // Schedule future actions
            if (orchestration.execution.scheduled.length > 0) {
                results.scheduled = await this.scheduleActions(orchestration.execution.scheduled);
            }
            
            // Set up conditional triggers
            if (orchestration.execution.conditional.length > 0) {
                results.conditional = await this.setupConditionalTriggers(orchestration.execution.conditional);
            }
            
            // Initialize monitoring
            results.monitoring = await this.initializeMonitoring(orchestration.monitoring);
            
            // Apply optimizations
            results.optimization = await this.applyOptimizations(orchestration.optimization);
            
            results.success = true;
            
        } catch (error) {
            console.error('Error executing master orchestration:', error);
            results.errors.push(error.message);
        }
        
        return results;
    }

    setupEventHandling() {
        // Decision engine events
        this.decisionEngine.on('decision_made', (data) => {
            this.handleDecisionEvent(data);
        });
        
        this.decisionEngine.on('decision_execution_completed', (data) => {
            this.handleExecutionEvent(data);
        });
        
        // Cross-channel events
        this.decisionEngine.on('cross_channel_performance', (metrics) => {
            this.updateChannelMetrics(metrics);
        });
        
        // System health events
        this.decisionEngine.on('processing_error', (error) => {
            this.handleSystemError(error);
        });
    }

    registerChannelHandlers() {
        // Register handlers for each channel
        const channels = ['chat', 'voice', 'email', 'sms', 'social', 'in_app'];
        
        channels.forEach(channel => {
            this.crossChannelOrchestrator.registerChannelHandler(channel, {
                execute: async (action) => {
                    return await this.executeChannelAction(channel, action);
                }
            });
        });
    }

    async executeChannelAction(channel, action) {
        // Route to appropriate channel handler
        switch (channel) {
            case 'chat':
                return await this.executeChatAction(action);
            case 'voice':
                return await this.executeVoiceAction(action);
            case 'email':
                return await this.executeEmailAction(action);
            case 'sms':
                return await this.executeSMSAction(action);
            case 'social':
                return await this.executeSocialAction(action);
            case 'in_app':
                return await this.executeInAppAction(action);
            default:
                throw new Error(`Unsupported channel: ${channel}`);
        }
    }

    startSystemMonitoring() {
        // Monitor system health every 30 seconds
        setInterval(async () => {
            await this.performHealthCheck();
        }, 30000);
        
        // Update metrics every minute
        setInterval(() => {
            this.updateGlobalMetrics();
        }, 60000);
        
        // Cleanup old data every hour
        setInterval(() => {
            this.cleanupOldData();
        }, 3600000);
    }

    async performHealthCheck() {
        const health = {
            timestamp: new Date(),
            components: {},
            overallHealth: 'healthy',
            issues: []
        };
        
        try {
            // Check each component
            health.components.geminiAI = await this.checkComponentHealth('geminiAI');
            health.components.decisionEngine = await this.checkComponentHealth('decisionEngine');
            health.components.journeyOrchestrator = await this.checkComponentHealth('journeyOrchestrator');
            health.components.crossChannelOrchestrator = await this.checkComponentHealth('crossChannelOrchestrator');
            
            // Determine overall health
            const unhealthyComponents = Object.values(health.components).filter(c => c.status !== 'healthy');
            
            if (unhealthyComponents.length === 0) {
                health.overallHealth = 'healthy';
            } else if (unhealthyComponents.length <= 2) {
                health.overallHealth = 'degraded';
            } else {
                health.overallHealth = 'unhealthy';
            }
            
            this.orchestrationState.systemHealth = health;
            
        } catch (error) {
            console.error('Error performing health check:', error);
            health.overallHealth = 'error';
            health.issues.push(error.message);
        }
    }

    async getSystemStatus() {
        return {
            health: this.orchestrationState.systemHealth,
            metrics: this.orchestrationState.globalMetrics,
            activeCustomers: this.orchestrationState.activeCustomers.size,
            uptime: process.uptime(),
            timestamp: new Date()
        };
    }

    async getAnalytics(timeRange = '24h') {
        return {
            performance: await this.getPerformanceAnalytics(timeRange),
            decisions: await this.getDecisionAnalytics(timeRange),
            channels: await this.getChannelAnalytics(timeRange),
            journeys: await this.getJourneyAnalytics(timeRange),
            predictions: await this.getPredictiveAnalytics(timeRange)
        };
    }

    // Utility methods for specific channel actions
    async executeChatAction(action) {
        // Implement chat-specific action execution
        console.log('Executing chat action:', action.action);
        return { success: true, channel: 'chat', action: action.action };
    }

    async executeVoiceAction(action) {
        // Implement voice-specific action execution
        console.log('Executing voice action:', action.action);
        return { success: true, channel: 'voice', action: action.action };
    }

    async executeEmailAction(action) {
        // Implement email-specific action execution
        console.log('Executing email action:', action.action);
        return { success: true, channel: 'email', action: action.action };
    }

    async executeSMSAction(action) {
        // Implement SMS-specific action execution
        console.log('Executing SMS action:', action.action);
        return { success: true, channel: 'sms', action: action.action };
    }

    async executeSocialAction(action) {
        // Implement social media-specific action execution
        console.log('Executing social action:', action.action);
        return { success: true, channel: 'social', action: action.action };
    }

    async executeInAppAction(action) {
        // Implement in-app notification action execution
        console.log('Executing in-app action:', action.action);
        return { success: true, channel: 'in_app', action: action.action };
    }

    handleOrchestrationError(customerId, event, error) {
        console.error(`Orchestration error for customer ${customerId}:`, error);
        
        return {
            customerId,
            error: error.message,
            fallback: {
                action: 'queue_for_human_review',
                reason: 'Orchestration system error',
                priority: 'high'
            },
            timestamp: new Date()
        };
    }
}

module.exports = MasterAIOrchestrator;
