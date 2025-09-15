const { EventEmitter } = require('events');
const Redis = require('redis');

class CrossChannelContextManager extends EventEmitter {
    constructor() {
        super();
        this.redis = Redis.createClient({
            host: process.env.REDIS_HOST || 'fixidesk-production-ready-v20-redis-1',
            port: process.env.REDIS_PORT || 6379,
            password: process.env.REDIS_PASSWORD
        });
        
        this.contextStore = new Map();
        this.channelSessions = new Map();
        this.handoffQueue = new Map();
        this.contextRetentionPeriod = 24 * 60 * 60 * 1000; // 24 hours
        
        this.channels = {
            chat: { priority: 1, realtime: true },
            email: { priority: 2, realtime: false },
            phone: { priority: 3, realtime: true },
            sms: { priority: 4, realtime: false },
            social: { priority: 5, realtime: false },
            web: { priority: 6, realtime: true }
        };

        this.initializeContextManager();
    }

    async initializeContextManager() {
        try {
            await this.redis.connect();
            
            // Subscribe to cross-channel events
            await this.redis.subscribe('channel:handoff', (message) => {
                this.handleChannelHandoff(JSON.parse(message));
            });

            await this.redis.subscribe('context:update', (message) => {
                this.handleContextUpdate(JSON.parse(message));
            });

            console.log('✅ Cross-Channel Context Manager initialized');
        } catch (error) {
            console.error('❌ Error initializing context manager:', error);
        }
    }

    async createUnifiedContext(customerId, initialChannel, sessionData) {
        try {
            const contextId = `ctx_${customerId}_${Date.now()}`;
            
            const unifiedContext = {
                contextId,
                customerId,
                createdAt: new Date().toISOString(),
                lastUpdated: new Date().toISOString(),
                activeChannels: [initialChannel],
                primaryChannel: initialChannel,
                
                // Customer profile aggregation
                customerProfile: {
                    preferences: await this.getCustomerPreferences(customerId),
                    history: await this.getCustomerHistory(customerId),
                    sentiment: { current: 'neutral', trend: 'stable' },
                    value_segment: await this.getCustomerValueSegment(customerId),
                    communication_style: await this.getPreferredCommunicationStyle(customerId)
                },

                // Conversation context
                conversationContext: {
                    intent: null,
                    topic: null,
                    urgency: 'normal',
                    resolution_status: 'open',
                    escalation_level: 0,
                    agent_notes: [],
                    ai_insights: []
                },

                // Technical context
                technicalContext: {
                    session_data: sessionData,
                    device_info: sessionData.deviceInfo || {},
                    location: sessionData.location || {},
                    referral_source: sessionData.referralSource || 'direct'
                },

                // Business context
                businessContext: {
                    account_status: await this.getAccountStatus(customerId),
                    subscription_info: await this.getSubscriptionInfo(customerId),
                    billing_status: await this.getBillingStatus(customerId),
                    usage_metrics: await this.getUsageMetrics(customerId),
                    support_tier: await this.getSupportTier(customerId)
                },

                // Channel-specific data
                channelData: {
                    [initialChannel]: {
                        sessionId: sessionData.sessionId,
                        startTime: new Date().toISOString(),
                        messages: [],
                        metadata: sessionData.metadata || {}
                    }
                },

                // Handoff management
                handoffData: {
                    pending: false,
                    source_channel: null,
                    target_channel: null,
                    reason: null,
                    agent_id: null,
                    handoff_time: null,
                    context_summary: null
                }
            };

            // Store context
            this.contextStore.set(contextId, unifiedContext);
            await this.redis.setEx(`context:${contextId}`, this.contextRetentionPeriod / 1000, 
                JSON.stringify(unifiedContext));

            // Link customer to context
            await this.redis.setEx(`customer:${customerId}:context`, this.contextRetentionPeriod / 1000, contextId);

            this.emit('context_created', { contextId, customerId, channel: initialChannel });

            return unifiedContext;

        } catch (error) {
            console.error('Error creating unified context:', error);
            return null;
        }
    }

    async updateContext(contextId, updateData, channel) {
        try {
            let context = this.contextStore.get(contextId);
            
            if (!context) {
                // Try to load from Redis
                const redisContext = await this.redis.get(`context:${contextId}`);
                if (redisContext) {
                    context = JSON.parse(redisContext);
                    this.contextStore.set(contextId, context);
                } else {
                    throw new Error(`Context ${contextId} not found`);
                }
            }

            // Update timestamp
            context.lastUpdated = new Date().toISOString();

            // Update conversation context
            if (updateData.message) {
                this.addMessageToContext(context, updateData.message, channel);
            }

            if (updateData.intent) {
                context.conversationContext.intent = updateData.intent;
            }

            if (updateData.sentiment) {
                this.updateSentimentContext(context, updateData.sentiment);
            }

            if (updateData.escalation) {
                context.conversationContext.escalation_level = updateData.escalation.level;
                context.conversationContext.agent_notes.push({
                    timestamp: new Date().toISOString(),
                    note: updateData.escalation.reason,
                    type: 'escalation'
                });
            }

            // Update technical context
            if (updateData.sessionData) {
                context.technicalContext.session_data = {
                    ...context.technicalContext.session_data,
                    ...updateData.sessionData
                };
            }

            // Update business context
            if (updateData.businessUpdate) {
                context.businessContext = {
                    ...context.businessContext,
                    ...updateData.businessUpdate
                };
            }

            // Ensure channel is tracked
            if (channel && !context.activeChannels.includes(channel)) {
                context.activeChannels.push(channel);
                context.channelData[channel] = {
                    sessionId: updateData.sessionId || `${channel}_${Date.now()}`,
                    startTime: new Date().toISOString(),
                    messages: [],
                    metadata: updateData.metadata || {}
                };
            }

            // Store updated context
            this.contextStore.set(contextId, context);
            await this.redis.setEx(`context:${contextId}`, this.contextRetentionPeriod / 1000, 
                JSON.stringify(context));

            // Publish update event
            await this.redis.publish('context:update', JSON.stringify({
                contextId,
                customerId: context.customerId,
                channel,
                updateType: Object.keys(updateData)[0],
                timestamp: context.lastUpdated
            }));

            this.emit('context_updated', { contextId, channel, updateData });

            return context;

        } catch (error) {
            console.error('Error updating context:', error);
            return null;
        }
    }

    async initiateChannelHandoff(contextId, sourceChannel, targetChannel, reason, agentId = null) {
        try {
            const context = await this.getContext(contextId);
            if (!context) {
                throw new Error(`Context ${contextId} not found`);
            }

            // Prepare handoff data
            const handoffData = {
                contextId,
                customerId: context.customerId,
                sourceChannel,
                targetChannel,
                reason,
                agentId,
                timestamp: new Date().toISOString(),
                contextSummary: await this.generateContextSummary(context),
                priority: this.calculateHandoffPriority(context, reason),
                estimatedWaitTime: await this.estimateWaitTime(targetChannel, context.customerProfile.value_segment)
            };

            // Update context with handoff info
            context.handoffData = {
                pending: true,
                source_channel: sourceChannel,
                target_channel: targetChannel,
                reason: reason,
                agent_id: agentId,
                handoff_time: handoffData.timestamp,
                context_summary: handoffData.contextSummary
            };

            // Add to handoff queue
            this.handoffQueue.set(contextId, handoffData);

            // Store updated context
            await this.updateContext(contextId, { handoffUpdate: context.handoffData }, sourceChannel);

            // Publish handoff event
            await this.redis.publish('channel:handoff', JSON.stringify(handoffData));

            // Notify target channel
            await this.notifyTargetChannel(handoffData);

            this.emit('handoff_initiated', handoffData);

            return handoffData;

        } catch (error) {
            console.error('Error initiating channel handoff:', error);
            return null;
        }
    }

    async completeChannelHandoff(contextId, targetChannel, agentId) {
        try {
            const context = await this.getContext(contextId);
            const handoffData = this.handoffQueue.get(contextId);

            if (!context || !handoffData) {
                throw new Error('Handoff data not found');
            }

            // Update context
            context.handoffData.pending = false;
            context.primaryChannel = targetChannel;
            context.conversationContext.agent_notes.push({
                timestamp: new Date().toISOString(),
                note: `Handoff completed from ${handoffData.sourceChannel} to ${targetChannel}`,
                type: 'handoff_completion',
                agent_id: agentId
            });

            // Initialize target channel data if needed
            if (!context.channelData[targetChannel]) {
                context.channelData[targetChannel] = {
                    sessionId: `${targetChannel}_${Date.now()}`,
                    startTime: new Date().toISOString(),
                    messages: [],
                    metadata: { handoff_source: handoffData.sourceChannel }
                };
            }

            // Remove from handoff queue
            this.handoffQueue.delete(contextId);

            // Update context
            await this.updateContext(contextId, { handoffCompletion: true }, targetChannel);

            this.emit('handoff_completed', {
                contextId,
                sourceChannel: handoffData.sourceChannel,
                targetChannel,
                agentId,
                duration: Date.now() - new Date(handoffData.timestamp).getTime()
            });

            return context;

        } catch (error) {
            console.error('Error completing channel handoff:', error);
            return null;
        }
    }

    async getContext(contextId) {
        try {
            let context = this.contextStore.get(contextId);
            
            if (!context) {
                const redisContext = await this.redis.get(`context:${contextId}`);
                if (redisContext) {
                    context = JSON.parse(redisContext);
                    this.contextStore.set(contextId, context);
                }
            }

            return context;
        } catch (error) {
            console.error('Error getting context:', error);
            return null;
        }
    }

    async getCustomerContext(customerId) {
        try {
            const contextId = await this.redis.get(`customer:${customerId}:context`);
            if (contextId) {
                return await this.getContext(contextId);
            }
            return null;
        } catch (error) {
            console.error('Error getting customer context:', error);
            return null;
        }
    }

    async generateContextSummary(context) {
        const summary = {
            customer_id: context.customerId,
            duration: this.calculateSessionDuration(context),
            primary_intent: context.conversationContext.intent,
            current_topic: context.conversationContext.topic,
            sentiment: context.customerProfile.sentiment.current,
            urgency: context.conversationContext.urgency,
            resolution_status: context.conversationContext.resolution_status,
            
            key_points: this.extractKeyPoints(context),
            customer_requests: this.extractCustomerRequests(context),
            agent_actions: this.extractAgentActions(context),
            
            technical_details: {
                device: context.technicalContext.device_info.type || 'unknown',
                location: context.technicalContext.location.country || 'unknown',
                session_quality: this.assessSessionQuality(context)
            },
            
            business_context: {
                account_status: context.businessContext.account_status,
                support_tier: context.businessContext.support_tier,
                value_segment: context.customerProfile.value_segment
            },
            
            recommended_actions: await this.generateRecommendedActions(context)
        };

        return summary;
    }

    addMessageToContext(context, message, channel) {
        if (!context.channelData[channel]) {
            context.channelData[channel] = {
                sessionId: `${channel}_${Date.now()}`,
                startTime: new Date().toISOString(),
                messages: [],
                metadata: {}
            };
        }

        context.channelData[channel].messages.push({
            timestamp: new Date().toISOString(),
            content: message.content,
            sender: message.sender,
            type: message.type || 'text',
            metadata: message.metadata || {}
        });

        // Update conversation context based on message
        if (message.intent) {
            context.conversationContext.intent = message.intent;
        }

        if (message.topic) {
            context.conversationContext.topic = message.topic;
        }
    }

    updateSentimentContext(context, sentimentData) {
        const previousSentiment = context.customerProfile.sentiment.current;
        context.customerProfile.sentiment.current = sentimentData.sentiment;
        
        // Determine trend
        if (sentimentData.score > 0.6 && previousSentiment !== 'positive') {
            context.customerProfile.sentiment.trend = 'improving';
        } else if (sentimentData.score < 0.4 && previousSentiment !== 'negative') {
            context.customerProfile.sentiment.trend = 'declining';
        } else {
            context.customerProfile.sentiment.trend = 'stable';
        }

        // Add sentiment history
        if (!context.customerProfile.sentiment.history) {
            context.customerProfile.sentiment.history = [];
        }
        
        context.customerProfile.sentiment.history.push({
            timestamp: new Date().toISOString(),
            sentiment: sentimentData.sentiment,
            score: sentimentData.score,
            confidence: sentimentData.confidence
        });
    }

    calculateHandoffPriority(context, reason) {
        let priority = 'normal';

        // High priority conditions
        if (context.customerProfile.value_segment === 'high') priority = 'high';
        if (context.conversationContext.urgency === 'high') priority = 'high';
        if (context.conversationContext.escalation_level > 1) priority = 'high';
        if (reason === 'technical_escalation') priority = 'high';
        if (context.customerProfile.sentiment.current === 'negative') priority = 'high';

        // Critical priority conditions
        if (reason === 'emergency') priority = 'critical';
        if (context.conversationContext.escalation_level > 2) priority = 'critical';

        return priority;
    }

    async estimateWaitTime(targetChannel, valueSegment) {
        // Simplified wait time estimation
        const baseTimes = {
            chat: 2,
            phone: 5,
            email: 30,
            sms: 10
        };

        const segmentMultiplier = {
            high: 0.5,
            medium: 1.0,
            low: 1.5
        };

        const baseTime = baseTimes[targetChannel] || 5;
        const multiplier = segmentMultiplier[valueSegment] || 1.0;

        return Math.round(baseTime * multiplier);
    }

    async notifyTargetChannel(handoffData) {
        // Emit notification for target channel systems
        this.emit('channel_notification', {
            channel: handoffData.targetChannel,
            type: 'incoming_handoff',
            data: handoffData,
            priority: handoffData.priority
        });
    }

    calculateSessionDuration(context) {
        const start = new Date(context.createdAt);
        const end = new Date(context.lastUpdated);
        return Math.round((end - start) / 1000 / 60); // minutes
    }

    extractKeyPoints(context) {
        const keyPoints = [];
        
        // Extract from agent notes
        for (const note of context.conversationContext.agent_notes) {
            if (note.type === 'key_point' || note.type === 'important') {
                keyPoints.push(note.note);
            }
        }

        return keyPoints;
    }

    extractCustomerRequests(context) {
        const requests = [];
        
        // Analyze messages for requests
        for (const [channel, channelData] of Object.entries(context.channelData)) {
            for (const message of channelData.messages) {
                if (message.sender === 'customer' && message.type === 'request') {
                    requests.push({
                        channel,
                        timestamp: message.timestamp,
                        request: message.content,
                        status: message.metadata?.status || 'pending'
                    });
                }
            }
        }

        return requests;
    }

    extractAgentActions(context) {
        const actions = [];
        
        for (const note of context.conversationContext.agent_notes) {
            if (note.type === 'action') {
                actions.push({
                    timestamp: note.timestamp,
                    action: note.note,
                    agent_id: note.agent_id
                });
            }
        }

        return actions;
    }

    assessSessionQuality(context) {
        // Simple quality assessment
        const duration = this.calculateSessionDuration(context);
        const messageCount = Object.values(context.channelData)
            .reduce((total, channel) => total + channel.messages.length, 0);

        if (duration > 30 && messageCount > 10) return 'high';
        if (duration > 10 && messageCount > 5) return 'medium';
        return 'low';
    }

    async generateRecommendedActions(context) {
        const actions = [];

        // Based on sentiment
        if (context.customerProfile.sentiment.current === 'negative') {
            actions.push('Priority handling required - negative sentiment detected');
        }

        // Based on escalation level
        if (context.conversationContext.escalation_level > 0) {
            actions.push('Escalated issue - review previous interactions');
        }

        // Based on customer value
        if (context.customerProfile.value_segment === 'high') {
            actions.push('High-value customer - provide premium support');
        }

        return actions;
    }

    // Customer data retrieval methods (simplified)
    async getCustomerPreferences(customerId) {
        return {
            communication_channel: 'email',
            language: 'en',
            timezone: 'UTC',
            contact_time: 'business_hours'
        };
    }

    async getCustomerHistory(customerId) {
        return {
            total_interactions: 0,
            last_interaction: null,
            common_issues: [],
            satisfaction_average: 0.7
        };
    }

    async getCustomerValueSegment(customerId) {
        return 'medium'; // Simplified
    }

    async getPreferredCommunicationStyle(customerId) {
        return 'professional'; // Simplified
    }

    async getAccountStatus(customerId) {
        return 'active'; // Simplified
    }

    async getSubscriptionInfo(customerId) {
        return {
            plan: 'standard',
            status: 'active',
            renewal_date: '2024-12-31'
        };
    }

    async getBillingStatus(customerId) {
        return 'current'; // Simplified
    }

    async getUsageMetrics(customerId) {
        return {
            daily_active: true,
            feature_usage: 'moderate',
            last_login: new Date().toISOString()
        };
    }

    async getSupportTier(customerId) {
        return 'standard'; // Simplified
    }

    // Public API methods
    async startCustomerSession(customerId, channel, sessionData) {
        return await this.createUnifiedContext(customerId, channel, sessionData);
    }

    async addInteraction(contextId, interaction, channel) {
        return await this.updateContext(contextId, { message: interaction }, channel);
    }

    async requestHandoff(contextId, targetChannel, reason, agentId) {
        const sourceChannel = (await this.getContext(contextId))?.primaryChannel;
        return await this.initiateChannelHandoff(contextId, sourceChannel, targetChannel, reason, agentId);
    }

    async acceptHandoff(contextId, targetChannel, agentId) {
        return await this.completeChannelHandoff(contextId, targetChannel, agentId);
    }

    getActiveHandoffs() {
        return Array.from(this.handoffQueue.values());
    }

    async getContextSummary(contextId) {
        const context = await this.getContext(contextId);
        return context ? await this.generateContextSummary(context) : null;
    }

    // Event handlers
    async handleChannelHandoff(handoffData) {
        console.log(`Processing handoff: ${handoffData.sourceChannel} → ${handoffData.targetChannel}`);
        // Additional handoff processing logic
    }

    async handleContextUpdate(updateData) {
        console.log(`Context updated: ${updateData.contextId} on ${updateData.channel}`);
        // Additional update processing logic
    }
}

module.exports = { CrossChannelContextManager };
