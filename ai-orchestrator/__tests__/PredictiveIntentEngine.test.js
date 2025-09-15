const { PredictiveIntentEngine } = require('../services/PredictiveIntentEngine');

describe('PredictiveIntentEngine', () => {
    let engine;
    
    beforeEach(() => {
        engine = new PredictiveIntentEngine();
    });

    afterEach(() => {
        if (engine) {
            engine.removeAllListeners();
        }
    });

    describe('Customer Behavior Analysis', () => {
        test('should analyze customer behavior with session data', async () => {
            const customerId = 'test_customer_123';
            const sessionData = {
                pageViews: ['/pricing', '/features', '/support'],
                timeSpent: 450,
                clickPatterns: ['pricing_button', 'feature_demo'],
                searchQueries: ['billing help', 'upgrade plan'],
                deviceInfo: { type: 'desktop', browser: 'chrome' }
            };

            const result = await engine.analyzeCustomerBehavior(customerId, sessionData);

            expect(result).toBeDefined();
            expect(result.customerId).toBe(customerId);
            expect(result.patterns).toBeDefined();
            expect(result.predictions).toBeDefined();
            expect(result.confidence).toBeGreaterThan(0);
        });

        test('should detect pricing interest from page views', async () => {
            const sessionData = {
                pageViews: ['/pricing', '/pricing/enterprise', '/pricing/compare'],
                timeSpent: 300,
                clickPatterns: [],
                searchQueries: []
            };

            const analysis = await engine.analyzeSessionBehavior(sessionData);

            expect(analysis.intent_signals).toContain('pricing_interest');
            expect(analysis.behavior_type).toBe('price_sensitive');
        });

        test('should detect support needs from page views and queries', async () => {
            const sessionData = {
                pageViews: ['/support', '/help/troubleshooting'],
                timeSpent: 200,
                clickPatterns: [],
                searchQueries: ['not working', 'help urgent']
            };

            const analysis = await engine.analyzeSessionBehavior(sessionData);

            expect(analysis.intent_signals).toContain('support_need');
            expect(analysis.urgency_indicators).toContain('urgent_language');
        });

        test('should calculate engagement level correctly', () => {
            const highEngagement = engine.calculateEngagementLevel(600, 15);
            const lowEngagement = engine.calculateEngagementLevel(30, 2);

            expect(highEngagement).toBeGreaterThan(lowEngagement);
            expect(highEngagement).toBeLessThanOrEqual(1);
            expect(lowEngagement).toBeGreaterThanOrEqual(0);
        });
    });

    describe('Historical Pattern Analysis', () => {
        test('should analyze support frequency correctly', () => {
            const recentTickets = [
                { created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString() },
                { created_at: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString() },
                { created_at: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString() }
            ];

            const frequency = engine.calculateSupportFrequency(recentTickets);
            expect(['none', 'low', 'medium', 'high']).toContain(frequency);
        });

        test('should analyze satisfaction trend', () => {
            const satisfactionScores = [
                { rating: 3, timestamp: '2024-01-01' },
                { rating: 4, timestamp: '2024-01-02' },
                { rating: 5, timestamp: '2024-01-03' }
            ];

            const trend = engine.analyzeSatisfactionTrend(satisfactionScores);

            expect(trend).toHaveProperty('trend');
            expect(trend).toHaveProperty('average');
            expect(trend.average).toBe(4);
        });

        test('should categorize historical issues', () => {
            const pastTickets = [
                { category: 'billing' },
                { category: 'technical' },
                { category: 'billing' },
                { category: 'general' }
            ];

            const categories = engine.categorizeHistoricalIssues(pastTickets);

            expect(categories.billing).toBe(2);
            expect(categories.technical).toBe(1);
            expect(categories.general).toBe(1);
        });
    });

    describe('Behavior Predictions', () => {
        test('should calculate contact support probability', () => {
            const sessionAnalysis = {
                intent_signals: ['support_need'],
                urgency_indicators: ['urgent_language'],
                behavior_type: 'support_dependent'
            };
            const historicalAnalysis = {
                support_frequency: 'high'
            };

            const probability = engine.calculateContactSupportProbability(sessionAnalysis, historicalAnalysis);

            expect(probability).toBeGreaterThan(0.5);
            expect(probability).toBeLessThanOrEqual(1);
        });

        test('should calculate purchase probability', () => {
            const sessionAnalysis = {
                intent_signals: ['pricing_interest', 'feature_exploration'],
                engagement_level: 0.8
            };
            const historicalAnalysis = {};

            const probability = engine.calculatePurchaseProbability(sessionAnalysis, historicalAnalysis);

            expect(probability).toBeGreaterThan(0.5);
            expect(probability).toBeLessThanOrEqual(1);
        });

        test('should recommend appropriate approach', () => {
            const predictions = {
                support_need_likelihood: 0.8,
                next_action_probability: {
                    contact_support: 0.7,
                    cancel_service: 0.2
                }
            };

            const approach = engine.recommendApproach(predictions);
            expect(approach).toBe('proactive_support_outreach');
        });
    });

    describe('Session Tracking', () => {
        test('should track customer session', async () => {
            const customerId = 'test_customer_456';
            const sessionData = {
                pageViews: ['/dashboard'],
                timeSpent: 120,
                clickPatterns: ['menu_click'],
                searchQueries: []
            };

            const result = await engine.trackCustomerSession(customerId, sessionData);

            expect(result).toBeDefined();
            expect(result.customerId).toBe(customerId);
        });

        test('should get predictive insights', async () => {
            const customerId = 'test_customer_789';
            const sessionData = { pageViews: ['/home'], timeSpent: 60 };

            await engine.trackCustomerSession(customerId, sessionData);
            const insights = await engine.getPredictiveInsights(customerId);

            expect(insights).toBeDefined();
            expect(insights.customerId).toBe(customerId);
        });
    });

    describe('Recommendations', () => {
        test('should generate proactive support recommendations', async () => {
            const behaviorProfile = {
                predictions: {
                    support_need_likelihood: 0.7,
                    churn_risk_score: 0.3,
                    next_action_probability: { upgrade_plan: 0.2 }
                },
                patterns: {}
            };

            const recommendations = await engine.generateRecommendations(behaviorProfile);

            expect(recommendations).toBeInstanceOf(Array);
            expect(recommendations.length).toBeGreaterThan(0);
            expect(recommendations[0]).toHaveProperty('type');
            expect(recommendations[0]).toHaveProperty('priority');
            expect(recommendations[0]).toHaveProperty('action');
        });

        test('should generate retention recommendations for high churn risk', async () => {
            const behaviorProfile = {
                predictions: {
                    support_need_likelihood: 0.3,
                    churn_risk_score: 0.8,
                    next_action_probability: { cancel_service: 0.7 }
                },
                patterns: {}
            };

            const recommendations = await engine.generateRecommendations(behaviorProfile);
            const retentionRec = recommendations.find(r => r.type === 'retention');

            expect(retentionRec).toBeDefined();
            expect(retentionRec.priority).toBe('critical');
        });
    });

    describe('Edge Cases', () => {
        test('should handle empty session data', async () => {
            const customerId = 'test_customer_empty';
            const sessionData = {};

            const result = await engine.analyzeCustomerBehavior(customerId, sessionData);

            expect(result).toBeDefined();
            expect(result.confidence).toBeGreaterThanOrEqual(0);
        });

        test('should handle missing historical data', async () => {
            const customerId = 'test_customer_new';
            const sessionData = { pageViews: ['/home'], timeSpent: 30 };

            const result = await engine.analyzeCustomerBehavior(customerId, sessionData, {});

            expect(result).toBeDefined();
            expect(result.customerId).toBe(customerId);
        });

        test('should handle invalid customer ID', async () => {
            const result = await engine.getPredictiveInsights('nonexistent_customer');
            expect(result).toBeNull();
        });
    });

    describe('Event Emission', () => {
        test('should emit behavior_analyzed event', async () => {
            const customerId = 'test_customer_events';
            const sessionData = { pageViews: ['/test'], timeSpent: 100 };

            let eventEmitted = false;
            engine.on('behavior_analyzed', (data) => {
                eventEmitted = true;
                expect(data.customerId).toBe(customerId);
                expect(data.profile).toBeDefined();
                expect(data.recommendations).toBeDefined();
            });

            await engine.analyzeCustomerBehavior(customerId, sessionData);
            expect(eventEmitted).toBe(true);
        });
    });
});
