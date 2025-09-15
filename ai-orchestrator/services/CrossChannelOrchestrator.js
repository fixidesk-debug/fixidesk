const AdvancedGeminiAI = require('./AdvancedGeminiAI');
const RealTimeDecisionEngine = require('./RealTimeDecisionEngine');
const CustomerJourneyOrchestrator = require('./CustomerJourneyOrchestrator');
const NextBestActionEngine = require('./NextBestActionEngine');

class CrossChannelOrchestrator {
    constructor(geminiApiKey) {
        this.geminiAI = new AdvancedGeminiAI(geminiApiKey);
        this.decisionEngine = new RealTimeDecisionEngine(geminiApiKey);
        this.journeyOrchestrator = new CustomerJourneyOrchestrator(geminiApiKey);
        this.nextBestActionEngine = new NextBestActionEngine(geminiApiKey);
        
        // Channel configurations and capabilities
        this.channelConfigs = {
            chat: {
                realtime: true,
                supportedActions: ['message', 'file_share', 'screen_share', 'escalate'],
                responseTime: 'immediate',
                contextRetention: 'session',
                personalization: 'high',
                automation: 'full'
            },
            voice: {
                realtime: true,
                supportedActions: ['call', 'transfer', 'conference', 'voicemail'],
                responseTime: 'immediate',
                contextRetention: 'call',
                personalization: 'high',
                automation: 'partial'
            },
            email: {
                realtime: false,
                supportedActions: ['send', 'reply', 'forward', 'template'],
                responseTime: 'within_hour',
                contextRetention: 'thread',
                personalization: 'high',
                automation: 'full'
            },
            sms: {
                realtime: true,
                supportedActions: ['send', 'reply', 'media'],
                responseTime: 'within_minutes',
                contextRetention: 'conversation',
                personalization: 'medium',
                automation: 'full'
            },
            social: {
                realtime: true,
                supportedActions: ['post', 'reply', 'dm', 'mention'],
                responseTime: 'within_minutes',
                contextRetention: 'thread',
                personalization: 'medium',
                automation: 'partial'
            },
            in_app: {
                realtime: true,
                supportedActions: ['notification', 'modal', 'banner', 'guide'],
                responseTime: 'immediate',
                contextRetention: 'session',
                personalization: 'high',
                automation: 'full'
            }
        };
        
        // Unified customer context store
        this.customerContexts = new Map();
        this.channelSessions = new Map();
        this.crossChannelConversations = new Map();
        
        // Channel integration handlers
        this.channelHandlers = new Map();
        
        // Orchestration rules
        this.orchestrationRules = {
            channelSwitching: {
                urgency_escalation: ['chat', 'voice'],
                complex_issues: ['email', 'voice'],
                follow_up: ['email', 'sms'],
                proactive: ['in_app', 'email']
            },
            contextHandoff: {
                preserve_always: ['customer_id', 'issue_summary', 'sentiment', 'priority'],
                preserve_conditional: ['conversation_history', 'attachments', 'preferences'],
                channel_specific: ['session_data', 'ui_state', 'call_recording']
            },
            responseCoordination: {
                avoid_duplicates: true,
                maintain_consistency: true,
                respect_preferences: true,
                optimize_timing: true
            }
        };
        
        // Start orchestration services
        this.startOrchestration();
    }

    async orchestrateCustomerInteraction(customerId, interaction) {
        try {
            // Get or create unified customer context
            const unifiedContext = await this.getUnifiedCustomerContext(customerId);
            
            // Process the interaction in context
            const processedInteraction = await this.processInteractionInContext(interaction, unifiedContext);
            
            // Determine optimal channel strategy
            const channelStrategy = await this.determineChannelStrategy(processedInteraction, unifiedContext);
            
            // Orchestrate cross-channel response
            const orchestratedResponse = await this.orchestrateCrossChannelResponse(
                processedInteraction, 
                channelStrategy, 
                unifiedContext
            );
            
            // Execute coordinated actions
            const executionResults = await this.executeCoordinatedActions(orchestratedResponse);
            
            // Update unified context
            await this.updateUnifiedContext(customerId, processedInteraction, orchestratedResponse, executionResults);
            
            // Monitor and optimize
            this.monitorCrossChannelPerformance(customerId, orchestratedResponse, executionResults);
            
            return {
                customerId,
                interaction: processedInteraction,
                channelStrategy,
                orchestratedResponse,
                executionResults,
                unifiedContext: this.sanitizeContext(unifiedContext)
            };
            
        } catch (error) {
            console.error('Error orchestrating customer interaction:', error);
            return this.getFallbackOrchestration(customerId, interaction);
        }
    }

    async getUnifiedCustomerContext(customerId) {
        let context = this.customerContexts.get(customerId);
        
        if (!context) {
            context = await this.buildUnifiedContext(customerId);
            this.customerContexts.set(customerId, context);
        } else {
            // Refresh context with recent data
            context = await this.refreshUnifiedContext(context);
        }
        
        return context;
    }

    async buildUnifiedContext(customerId) {
        const context = {
            customerId,
            profile: {},
            preferences: {},
            history: {
                interactions: [],
                channels: {},
                journeys: [],
                decisions: []
            },
            currentState: {
                activeChannels: [],
                ongoingConversations: [],
                pendingActions: [],
                sentiment: 'neutral',
                priority: 'medium'
            },
            insights: {
                patterns: [],
                preferences: {},
                effectiveness: {},
                predictions: {}
            },
            lastUpdated: new Date()
        };
        
        try {
            // Load customer profile
            context.profile = await this.loadCustomerProfile(customerId);
            
            // Load interaction history across all channels
            context.history.interactions = await this.loadInteractionHistory(customerId);
            
            // Analyze channel usage patterns
            context.history.channels = await this.analyzeChannelUsage(customerId);
            
            // Get journey context
            context.history.journeys = await this.getJourneyHistory(customerId);
            
            // Load preferences
            context.preferences = await this.loadCustomerPreferences(customerId);
            
            // Generate insights
            context.insights = await this.generateCustomerInsights(context);
            
            // Determine current state
            context.currentState = await this.assessCurrentState(context);
            
        } catch (error) {
            console.error('Error building unified context:', error);
        }
        
        return context;
    }

    async processInteractionInContext(interaction, unifiedContext) {
        const processed = {
            ...interaction,
            enrichments: {
                contextualRelevance: await this.assessContextualRelevance(interaction, unifiedContext),
                sentimentAnalysis: await this.analyzeSentiment(interaction),
                intentRecognition: await this.recognizeIntent(interaction, unifiedContext),
                urgencyAssessment: await this.assessUrgency(interaction, unifiedContext),
                channelOptimization: await this.assessChannelOptimization(interaction, unifiedContext)
            },
            unifiedContext
        };
        
        // Add cross-channel correlation
        processed.enrichments.crossChannelCorrelation = await this.correlateCrossChannel(processed, unifiedContext);
        
        return processed;
    }

    async determineChannelStrategy(interaction, unifiedContext) {
        const strategy = {
            primary: interaction.channel,
            secondary: [],
            handoff: null,
            coordination: [],
            timing: {},
            personalization: {}
        };
        
        try {
            // Analyze current channel effectiveness
            const channelEffectiveness = await this.analyzeChannelEffectiveness(interaction, unifiedContext);
            
            // Determine if channel switch is beneficial
            const switchAnalysis = await this.analyzePotentialChannelSwitch(interaction, unifiedContext);
            
            if (switchAnalysis.recommended) {
                strategy.handoff = {
                    from: interaction.channel,
                    to: switchAnalysis.targetChannel,
                    reason: switchAnalysis.reason,
                    timing: switchAnalysis.timing,
                    contextTransfer: switchAnalysis.contextTransfer
                };
            }
            
            // Identify coordination opportunities
            strategy.coordination = await this.identifyCoordinationOpportunities(interaction, unifiedContext);
            
            // Optimize timing across channels
            strategy.timing = await this.optimizeChannelTiming(interaction, unifiedContext);
            
            // Generate channel-specific personalization
            strategy.personalization = await this.generateChannelPersonalization(interaction, unifiedContext);
            
            // Get AI strategy validation
            const aiValidation = await this.validateChannelStrategy(strategy, interaction, unifiedContext);
            strategy.aiValidation = aiValidation;
            
        } catch (error) {
            console.error('Error determining channel strategy:', error);
        }
        
        return strategy;
    }

    async orchestrateCrossChannelResponse(interaction, channelStrategy, unifiedContext) {
        const orchestration = {
            primary: null,
            secondary: [],
            coordination: [],
            timing: {},
            consistency: {},
            monitoring: {}
        };
        
        try {
            // Generate primary channel response
            orchestration.primary = await this.generatePrimaryResponse(interaction, channelStrategy, unifiedContext);
            
            // Generate secondary channel actions
            if (channelStrategy.secondary.length > 0) {
                orchestration.secondary = await this.generateSecondaryActions(
                    interaction, 
                    channelStrategy, 
                    unifiedContext
                );
            }
            
            // Handle channel handoff if needed
            if (channelStrategy.handoff) {
                orchestration.handoff = await this.orchestrateChannelHandoff(
                    channelStrategy.handoff, 
                    interaction, 
                    unifiedContext
                );
            }
            
            // Coordinate simultaneous actions
            if (channelStrategy.coordination.length > 0) {
                orchestration.coordination = await this.coordinateSimultaneousActions(
                    channelStrategy.coordination, 
                    interaction, 
                    unifiedContext
                );
            }
            
            // Ensure message consistency
            orchestration.consistency = await this.ensureMessageConsistency(orchestration);
            
            // Set up monitoring
            orchestration.monitoring = this.setupResponseMonitoring(orchestration, interaction);
            
        } catch (error) {
            console.error('Error orchestrating cross-channel response:', error);
        }
        
        return orchestration;
    }

    async executeCoordinatedActions(orchestration) {
        const results = {
            primary: null,
            secondary: [],
            handoff: null,
            coordination: [],
            timing: {},
            errors: []
        };
        
        try {
            // Execute primary action
            if (orchestration.primary) {
                results.primary = await this.executeChannelAction(orchestration.primary);
            }
            
            // Execute secondary actions
            if (orchestration.secondary.length > 0) {
                results.secondary = await Promise.all(
                    orchestration.secondary.map(action => this.executeChannelAction(action))
                );
            }
            
            // Execute handoff if needed
            if (orchestration.handoff) {
                results.handoff = await this.executeChannelHandoff(orchestration.handoff);
            }
            
            // Execute coordinated actions
            if (orchestration.coordination.length > 0) {
                results.coordination = await this.executeCoordinatedChannelActions(orchestration.coordination);
            }
            
            // Record timing
            results.timing = {
                started: new Date(),
                completed: new Date(),
                duration: 0
            };
            
        } catch (error) {
            console.error('Error executing coordinated actions:', error);
            results.errors.push(error.message);
        }
        
        return results;
    }

    async executeChannelAction(action) {
        const handler = this.channelHandlers.get(action.channel);
        
        if (!handler) {
            throw new Error(`No handler found for channel: ${action.channel}`);
        }
        
        try {
            const result = await handler.execute(action);
            
            return {
                action: action.type,
                channel: action.channel,
                success: true,
                result,
                timestamp: new Date()
            };
            
        } catch (error) {
            console.error(`Error executing ${action.channel} action:`, error);
            
            return {
                action: action.type,
                channel: action.channel,
                success: false,
                error: error.message,
                timestamp: new Date()
            };
        }
    }

    async generatePrimaryResponse(interaction, channelStrategy, unifiedContext) {
        // Get next best action recommendation
        const nbaRecommendation = await this.nextBestActionEngine.recommendNextBestAction(
            interaction.customerId,
            {
                customerProfile: unifiedContext.profile,
                currentInteraction: interaction,
                channelContext: channelStrategy
            }
        );
        
        // Generate channel-optimized response
        const channelOptimizedResponse = await this.optimizeResponseForChannel(
            nbaRecommendation.recommendedAction,
            interaction.channel,
            unifiedContext
        );
        
        // Add personalization
        const personalizedResponse = await this.personalizeResponse(
            channelOptimizedResponse,
            unifiedContext,
            channelStrategy.personalization
        );
        
        return {
            type: 'primary_response',
            channel: interaction.channel,
            action: personalizedResponse,
            confidence: nbaRecommendation.confidence,
            reasoning: nbaRecommendation.reasoning,
            timing: 'immediate'
        };
    }

    async coordinateSimultaneousActions(coordinationActions, interaction, unifiedContext) {
        const coordinated = [];
        
        for (const coordination of coordinationActions) {
            const coordinatedAction = await this.createCoordinatedAction(
                coordination,
                interaction,
                unifiedContext
            );
            
            coordinated.push(coordinatedAction);
        }
        
        // Ensure timing coordination
        const timingCoordination = this.coordinateActionTiming(coordinated);
        
        return coordinated.map((action, index) => ({
            ...action,
            timing: timingCoordination[index]
        }));
    }

    async updateUnifiedContext(customerId, interaction, orchestration, results) {
        const context = this.customerContexts.get(customerId);
        
        if (context) {
            // Add interaction to history
            context.history.interactions.unshift({
                ...interaction,
                orchestration,
                results,
                timestamp: new Date()
            });
            
            // Update channel usage
            const channel = interaction.channel;
            if (!context.history.channels[channel]) {
                context.history.channels[channel] = { count: 0, lastUsed: null, effectiveness: 0 };
            }
            context.history.channels[channel].count++;
            context.history.channels[channel].lastUsed = new Date();
            
            // Update current state
            context.currentState.sentiment = interaction.enrichments?.sentimentAnalysis?.sentiment || context.currentState.sentiment;
            context.currentState.priority = interaction.enrichments?.urgencyAssessment?.priority || context.currentState.priority;
            
            // Update insights
            context.insights = await this.updateCustomerInsights(context, interaction, orchestration, results);
            
            // Update timestamp
            context.lastUpdated = new Date();
            
            // Trim history if too large
            if (context.history.interactions.length > 100) {
                context.history.interactions = context.history.interactions.slice(0, 100);
            }
        }
    }

    registerChannelHandler(channel, handler) {
        this.channelHandlers.set(channel, handler);
    }

    startOrchestration() {
        // Set up event listeners for cross-channel coordination
        this.decisionEngine.on('decision_made', (data) => {
            this.handleDecisionEvent(data);
        });
        
        // Monitor channel performance
        setInterval(() => {
            this.monitorChannelPerformance();
        }, 60000); // Every minute
        
        // Clean up old contexts
        setInterval(() => {
            this.cleanupOldContexts();
        }, 300000); // Every 5 minutes
    }

    handleDecisionEvent(data) {
        // Coordinate decision across channels if needed
        if (data.decision.actions.length > 1) {
            this.coordinateDecisionAcrossChannels(data);
        }
    }

    monitorCrossChannelPerformance(customerId, orchestration, results) {
        // Track performance metrics
        const metrics = {
            customerId,
            channels: orchestration.primary ? [orchestration.primary.channel] : [],
            success: results.primary?.success || false,
            responseTime: results.timing?.duration || 0,
            consistency: this.measureConsistency(orchestration, results),
            customerSatisfaction: null // Would be updated later based on feedback
        };
        
        // Emit performance event
        this.decisionEngine.emit('cross_channel_performance', metrics);
    }

    sanitizeContext(context) {
        return {
            customerId: context.customerId,
            currentState: context.currentState,
            preferences: context.preferences,
            insights: {
                patterns: context.insights.patterns,
                effectiveness: context.insights.effectiveness
            },
            lastUpdated: context.lastUpdated
        };
    }

    getFallbackOrchestration(customerId, interaction) {
        return {
            customerId,
            interaction,
            channelStrategy: {
                primary: interaction.channel,
                secondary: [],
                handoff: null
            },
            orchestratedResponse: {
                primary: {
                    type: 'fallback_response',
                    channel: interaction.channel,
                    action: {
                        action: 'acknowledge',
                        message: 'Thank you for contacting us. We are processing your request.',
                        timing: 'immediate'
                    }
                }
            },
            executionResults: {
                primary: { success: false, error: 'Fallback orchestration' }
            }
        };
    }
}

module.exports = CrossChannelOrchestrator;
