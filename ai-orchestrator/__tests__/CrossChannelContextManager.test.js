const { CrossChannelContextManager } = require('../services/CrossChannelContextManager');

// Mock Redis
jest.mock('redis', () => ({
    createClient: jest.fn(() => ({
        connect: jest.fn().mockResolvedValue(true),
        subscribe: jest.fn().mockResolvedValue(true),
        publish: jest.fn().mockResolvedValue(true),
        setEx: jest.fn().mockResolvedValue(true),
        get: jest.fn().mockResolvedValue(null)
    }))
}));

describe('CrossChannelContextManager', () => {
    let manager;
    
    beforeEach(() => {
        manager = new CrossChannelContextManager();
    });

    afterEach(() => {
        if (manager) {
            manager.removeAllListeners();
        }
    });

    describe('Unified Context Creation', () => {
        test('should create unified context for new customer session', async () => {
            const customerId = 'test_customer_123';
            const initialChannel = 'chat';
            const sessionData = {
                sessionId: 'chat_session_456',
                deviceInfo: { type: 'desktop', browser: 'chrome' },
                location: { country: 'US', city: 'New York' },
                referralSource: 'google',
                metadata: { campaign: 'summer_sale' }
            };

            const context = await manager.createUnifiedContext(customerId, initialChannel, sessionData);

            expect(context).toBeDefined();
            expect(context.customerId).toBe(customerId);
            expect(context.contextId).toMatch(/^ctx_/);
            expect(context.activeChannels).toContain(initialChannel);
            expect(context.primaryChannel).toBe(initialChannel);
            expect(context.customerProfile).toBeDefined();
            expect(context.conversationContext).toBeDefined();
            expect(context.technicalContext).toBeDefined();
            expect(context.businessContext).toBeDefined();
            expect(context.channelData[initialChannel]).toBeDefined();
        });

        test('should initialize all context sections properly', async () => {
            const customerId = 'test_customer_456';
            const sessionData = {
                sessionId: 'web_session_789',
                deviceInfo: { type: 'mobile', os: 'iOS' }
            };

            const context = await manager.createUnifiedContext(customerId, 'web', sessionData);

            // Check customer profile structure
            expect(context.customerProfile).toHaveProperty('preferences');
            expect(context.customerProfile).toHaveProperty('history');
            expect(context.customerProfile).toHaveProperty('sentiment');
            expect(context.customerProfile).toHaveProperty('value_segment');

            // Check conversation context structure
            expect(context.conversationContext).toHaveProperty('intent');
            expect(context.conversationContext).toHaveProperty('urgency');
            expect(context.conversationContext).toHaveProperty('resolution_status');
            expect(context.conversationContext.resolution_status).toBe('open');

            // Check technical context
            expect(context.technicalContext.session_data).toBeDefined();
            expect(context.technicalContext.device_info).toEqual(sessionData.deviceInfo);

            // Check handoff data initialization
            expect(context.handoffData.pending).toBe(false);
        });
    });

    describe('Context Updates', () => {
        test('should update context with new message', async () => {
            const customerId = 'test_customer_update';
            const contextId = 'ctx_test_123';
            const channel = 'chat';

            // Create initial context
            const initialContext = await manager.createUnifiedContext(customerId, channel, {
                sessionId: 'test_session'
            });

            // Update with message
            const updateData = {
                message: {
                    content: 'I need help with billing',
                    sender: 'customer',
                    type: 'text',
                    metadata: { timestamp: new Date().toISOString() }
                }
            };

            const updatedContext = await manager.updateContext(initialContext.contextId, updateData, channel);

            expect(updatedContext).toBeDefined();
            expect(updatedContext.channelData[channel].messages).toHaveLength(1);
            expect(updatedContext.channelData[channel].messages[0].content).toBe('I need help with billing');
            expect(updatedContext.lastUpdated).toBeDefined();
        });

        test('should update context with intent and sentiment', async () => {
            const customerId = 'test_customer_intent';
            const channel = 'email';

            const context = await manager.createUnifiedContext(customerId, channel, {});
            
            const updateData = {
                intent: 'billing_inquiry',
                sentiment: {
                    sentiment: 'negative',
                    score: 0.3,
                    confidence: 0.8
                }
            };

            const updatedContext = await manager.updateContext(context.contextId, updateData, channel);

            expect(updatedContext.conversationContext.intent).toBe('billing_inquiry');
            expect(updatedContext.customerProfile.sentiment.current).toBe('negative');
            expect(updatedContext.customerProfile.sentiment.history).toHaveLength(1);
        });

        test('should handle escalation updates', async () => {
            const customerId = 'test_customer_escalation';
            const context = await manager.createUnifiedContext(customerId, 'phone', {});

            const updateData = {
                escalation: {
                    level: 2,
                    reason: 'Customer dissatisfied with initial response'
                }
            };

            const updatedContext = await manager.updateContext(context.contextId, updateData, 'phone');

            expect(updatedContext.conversationContext.escalation_level).toBe(2);
            expect(updatedContext.conversationContext.agent_notes).toHaveLength(1);
            expect(updatedContext.conversationContext.agent_notes[0].type).toBe('escalation');
        });
    });

    describe('Channel Handoffs', () => {
        test('should initiate channel handoff successfully', async () => {
            const customerId = 'test_customer_handoff';
            const sourceChannel = 'chat';
            const targetChannel = 'phone';

            const context = await manager.createUnifiedContext(customerId, sourceChannel, {
                sessionId: 'chat_session_handoff'
            });

            const handoffData = await manager.initiateChannelHandoff(
                context.contextId,
                sourceChannel,
                targetChannel,
                'technical_escalation',
                'agent_123'
            );

            expect(handoffData).toBeDefined();
            expect(handoffData.sourceChannel).toBe(sourceChannel);
            expect(handoffData.targetChannel).toBe(targetChannel);
            expect(handoffData.reason).toBe('technical_escalation');
            expect(handoffData.contextSummary).toBeDefined();
            expect(handoffData.priority).toBeDefined();
        });

        test('should complete channel handoff', async () => {
            const customerId = 'test_customer_complete';
            const sourceChannel = 'email';
            const targetChannel = 'chat';

            const context = await manager.createUnifiedContext(customerId, sourceChannel, {});

            // Initiate handoff
            await manager.initiateChannelHandoff(
                context.contextId,
                sourceChannel,
                targetChannel,
                'faster_response_needed'
            );

            // Complete handoff
            const completedContext = await manager.completeChannelHandoff(
                context.contextId,
                targetChannel,
                'agent_456'
            );

            expect(completedContext).toBeDefined();
            expect(completedContext.handoffData.pending).toBe(false);
            expect(completedContext.primaryChannel).toBe(targetChannel);
            expect(completedContext.channelData[targetChannel]).toBeDefined();
            expect(completedContext.conversationContext.agent_notes.length).toBeGreaterThan(0);
        });

        test('should calculate handoff priority correctly', () => {
            const highValueContext = {
                customerProfile: { value_segment: 'high' },
                conversationContext: { urgency: 'normal', escalation_level: 0 }
            };

            const urgentContext = {
                customerProfile: { value_segment: 'medium' },
                conversationContext: { urgency: 'high', escalation_level: 1 }
            };

            const normalContext = {
                customerProfile: { value_segment: 'low' },
                conversationContext: { urgency: 'normal', escalation_level: 0 }
            };

            const highPriority = manager.calculateHandoffPriority(highValueContext, 'general');
            const urgentPriority = manager.calculateHandoffPriority(urgentContext, 'technical_escalation');
            const normalPriority = manager.calculateHandoffPriority(normalContext, 'general');

            expect(highPriority).toBe('high');
            expect(urgentPriority).toBe('high');
            expect(normalPriority).toBe('normal');
        });

        test('should estimate wait times based on channel and customer segment', async () => {
            const chatWaitHigh = await manager.estimateWaitTime('chat', 'high');
            const phoneWaitLow = await manager.estimateWaitTime('phone', 'low');
            const emailWaitMedium = await manager.estimateWaitTime('email', 'medium');

            expect(chatWaitHigh).toBeLessThan(phoneWaitLow);
            expect(typeof chatWaitHigh).toBe('number');
            expect(typeof phoneWaitLow).toBe('number');
            expect(typeof emailWaitMedium).toBe('number');
        });
    });

    describe('Context Retrieval', () => {
        test('should retrieve context by ID', async () => {
            const customerId = 'test_customer_retrieve';
            const originalContext = await manager.createUnifiedContext(customerId, 'sms', {});

            const retrievedContext = await manager.getContext(originalContext.contextId);

            expect(retrievedContext).toBeDefined();
            expect(retrievedContext.contextId).toBe(originalContext.contextId);
            expect(retrievedContext.customerId).toBe(customerId);
        });

        test('should retrieve context by customer ID', async () => {
            const customerId = 'test_customer_by_id';
            await manager.createUnifiedContext(customerId, 'social', {});

            const context = await manager.getCustomerContext(customerId);

            expect(context).toBeDefined();
            expect(context.customerId).toBe(customerId);
        });

        test('should return null for non-existent context', async () => {
            const context = await manager.getContext('non_existent_context');
            expect(context).toBeNull();
        });
    });

    describe('Context Summary Generation', () => {
        test('should generate comprehensive context summary', async () => {
            const customerId = 'test_customer_summary';
            const context = await manager.createUnifiedContext(customerId, 'chat', {
                sessionId: 'summary_session',
                deviceInfo: { type: 'desktop' },
                location: { country: 'US' }
            });

            // Add some conversation data
            await manager.updateContext(context.contextId, {
                message: {
                    content: 'I have a billing question',
                    sender: 'customer',
                    type: 'text'
                },
                intent: 'billing_inquiry'
            }, 'chat');

            const summary = await manager.generateContextSummary(context);

            expect(summary).toBeDefined();
            expect(summary.customer_id).toBe(customerId);
            expect(summary.primary_intent).toBe('billing_inquiry');
            expect(summary.technical_details).toBeDefined();
            expect(summary.business_context).toBeDefined();
            expect(summary.recommended_actions).toBeInstanceOf(Array);
        });

        test('should extract key points from context', () => {
            const context = {
                conversationContext: {
                    agent_notes: [
                        { type: 'key_point', note: 'Customer prefers email communication' },
                        { type: 'important', note: 'Account has billing issues' },
                        { type: 'general', note: 'Regular note' }
                    ]
                }
            };

            const keyPoints = manager.extractKeyPoints(context);

            expect(keyPoints).toHaveLength(2);
            expect(keyPoints).toContain('Customer prefers email communication');
            expect(keyPoints).toContain('Account has billing issues');
        });

        test('should extract customer requests from messages', () => {
            const context = {
                channelData: {
                    chat: {
                        messages: [
                            {
                                sender: 'customer',
                                type: 'request',
                                content: 'Please update my billing address',
                                timestamp: '2024-01-01T10:00:00Z',
                                metadata: { status: 'pending' }
                            },
                            {
                                sender: 'agent',
                                type: 'response',
                                content: 'I can help with that'
                            }
                        ]
                    }
                }
            };

            const requests = manager.extractCustomerRequests(context);

            expect(requests).toHaveLength(1);
            expect(requests[0].request).toBe('Please update my billing address');
            expect(requests[0].channel).toBe('chat');
            expect(requests[0].status).toBe('pending');
        });
    });

    describe('Message and Sentiment Handling', () => {
        test('should add messages to channel data', () => {
            const context = {
                channelData: {}
            };
            const message = {
                content: 'Test message',
                sender: 'customer',
                type: 'text',
                intent: 'general_inquiry'
            };

            manager.addMessageToContext(context, message, 'email');

            expect(context.channelData.email).toBeDefined();
            expect(context.channelData.email.messages).toHaveLength(1);
            expect(context.channelData.email.messages[0].content).toBe('Test message');
        });

        test('should update sentiment context with trend analysis', () => {
            const context = {
                customerProfile: {
                    sentiment: {
                        current: 'neutral',
                        trend: 'stable',
                        history: []
                    }
                }
            };

            const sentimentData = {
                sentiment: 'positive',
                score: 0.8,
                confidence: 0.9
            };

            manager.updateSentimentContext(context, sentimentData);

            expect(context.customerProfile.sentiment.current).toBe('positive');
            expect(context.customerProfile.sentiment.trend).toBe('improving');
            expect(context.customerProfile.sentiment.history).toHaveLength(1);
        });
    });

    describe('Session Duration and Quality Assessment', () => {
        test('should calculate session duration correctly', () => {
            const context = {
                createdAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(), // 30 minutes ago
                lastUpdated: new Date().toISOString()
            };

            const duration = manager.calculateSessionDuration(context);

            expect(duration).toBeCloseTo(30, 1); // Within 1 minute tolerance
        });

        test('should assess session quality', () => {
            const highQualityContext = {
                createdAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
                lastUpdated: new Date().toISOString(),
                channelData: {
                    chat: { messages: new Array(15).fill({ content: 'test' }) }
                }
            };

            const lowQualityContext = {
                createdAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
                lastUpdated: new Date().toISOString(),
                channelData: {
                    chat: { messages: [{ content: 'test' }] }
                }
            };

            const highQuality = manager.assessSessionQuality(highQualityContext);
            const lowQuality = manager.assessSessionQuality(lowQualityContext);

            expect(highQuality).toBe('high');
            expect(lowQuality).toBe('low');
        });
    });

    describe('Public API Methods', () => {
        test('should start customer session', async () => {
            const customerId = 'api_test_customer';
            const channel = 'web';
            const sessionData = { sessionId: 'api_session' };

            const context = await manager.startCustomerSession(customerId, channel, sessionData);

            expect(context).toBeDefined();
            expect(context.customerId).toBe(customerId);
            expect(context.primaryChannel).toBe(channel);
        });

        test('should add interaction to existing context', async () => {
            const customerId = 'interaction_test';
            const context = await manager.startCustomerSession(customerId, 'chat', {});

            const interaction = {
                content: 'New interaction',
                sender: 'customer',
                type: 'text'
            };

            const updatedContext = await manager.addInteraction(context.contextId, interaction, 'chat');

            expect(updatedContext).toBeDefined();
            expect(updatedContext.channelData.chat.messages).toHaveLength(1);
        });

        test('should request and accept handoffs', async () => {
            const customerId = 'handoff_api_test';
            const context = await manager.startCustomerSession(customerId, 'email', {});

            // Request handoff
            const handoffData = await manager.requestHandoff(
                context.contextId,
                'phone',
                'urgent_issue',
                'agent_789'
            );

            expect(handoffData).toBeDefined();
            expect(handoffData.targetChannel).toBe('phone');

            // Accept handoff
            const acceptedContext = await manager.acceptHandoff(
                context.contextId,
                'phone',
                'agent_789'
            );

            expect(acceptedContext.primaryChannel).toBe('phone');
            expect(acceptedContext.handoffData.pending).toBe(false);
        });

        test('should get active handoffs', async () => {
            const customerId = 'active_handoffs_test';
            const context = await manager.startCustomerSession(customerId, 'sms', {});

            await manager.requestHandoff(context.contextId, 'chat', 'test_reason');

            const activeHandoffs = manager.getActiveHandoffs();

            expect(activeHandoffs).toBeInstanceOf(Array);
            expect(activeHandoffs.length).toBeGreaterThan(0);
        });

        test('should get context summary', async () => {
            const customerId = 'summary_api_test';
            const context = await manager.startCustomerSession(customerId, 'chat', {});

            const summary = await manager.getContextSummary(context.contextId);

            expect(summary).toBeDefined();
            expect(summary.customer_id).toBe(customerId);
        });
    });

    describe('Event Emission', () => {
        test('should emit context_created event', async () => {
            let eventEmitted = false;
            manager.on('context_created', (data) => {
                eventEmitted = true;
                expect(data.customerId).toBeDefined();
                expect(data.contextId).toBeDefined();
                expect(data.channel).toBeDefined();
            });

            await manager.createUnifiedContext('event_test_customer', 'chat', {});
            expect(eventEmitted).toBe(true);
        });

        test('should emit handoff_initiated event', async () => {
            let eventEmitted = false;
            manager.on('handoff_initiated', (data) => {
                eventEmitted = true;
                expect(data.sourceChannel).toBeDefined();
                expect(data.targetChannel).toBeDefined();
                expect(data.reason).toBeDefined();
            });

            const context = await manager.createUnifiedContext('handoff_event_test', 'email', {});
            await manager.initiateChannelHandoff(context.contextId, 'email', 'phone', 'test_reason');

            expect(eventEmitted).toBe(true);
        });
    });

    describe('Error Handling', () => {
        test('should handle context creation errors gracefully', async () => {
            // Test with invalid parameters
            const result = await manager.createUnifiedContext(null, 'invalid_channel', {});
            
            // Should still create some form of context or handle gracefully
            expect(result).toBeDefined();
        });

        test('should handle handoff of non-existent context', async () => {
            const result = await manager.initiateChannelHandoff(
                'non_existent_context',
                'chat',
                'phone',
                'test_reason'
            );

            expect(result).toBeNull();
        });

        test('should handle updates to non-existent context', async () => {
            const result = await manager.updateContext('non_existent', {}, 'chat');
            expect(result).toBeNull();
        });
    });
});
