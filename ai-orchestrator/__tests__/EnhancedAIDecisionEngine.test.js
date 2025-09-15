const { EnhancedAIDecisionEngine } = require('../services/EnhancedAIDecisionEngine');

describe('EnhancedAIDecisionEngine', () => {
    let engine;
    
    beforeEach(() => {
        engine = new EnhancedAIDecisionEngine();
    });

    afterEach(() => {
        if (engine) {
            engine.removeAllListeners();
        }
    });

    describe('Autonomous Decision Making', () => {
        test('should make autonomous decision for simple refund request', async () => {
            const context = {
                customerId: 'test_customer_123',
                requestType: 'refund_request',
                requestData: { amount: 50, reason: 'not_satisfied' },
                customerProfile: { 
                    satisfaction_score: 0.4, 
                    clv: 2000,
                    support_frequency: 'low'
                },
                conversationHistory: [
                    { content: 'I want a refund', sender: 'customer' }
                ],
                urgencyLevel: 'normal'
            };

            const result = await engine.makeAutonomousDecision(context);

            expect(result).toBeDefined();
            expect(result.decision).toBeDefined();
            expect(result.execution).toBeDefined();
            expect(result.confidence).toBeGreaterThan(0);
            expect(typeof result.autonomous).toBe('boolean');
        });

        test('should escalate complex decisions with low confidence', async () => {
            const context = {
                customerId: 'test_customer_456',
                requestType: 'complex_technical_issue',
                requestData: { 
                    description: 'Complex integration problem with multiple systems failing',
                    amount: 5000
                },
                customerProfile: { 
                    satisfaction_score: 0.3, 
                    clv: 50000,
                    support_frequency: 'high'
                },
                conversationHistory: [
                    { content: 'This is a critical system failure affecting our entire operation', sender: 'customer' }
                ],
                urgencyLevel: 'high'
            };

            const result = await engine.makeAutonomousDecision(context);

            expect(result.decision.action).toBe('escalate');
            expect(result.autonomous).toBe(false);
            expect(result.execution.status).toBe('escalated');
        });

        test('should handle autonomous upgrade suggestions', async () => {
            const context = {
                customerId: 'test_customer_789',
                requestType: 'feature_inquiry',
                requestData: { feature: 'advanced_analytics' },
                customerProfile: { 
                    satisfaction_score: 0.8, 
                    clv: 15000,
                    support_frequency: 'low'
                },
                conversationHistory: [
                    { content: 'I need advanced reporting features', sender: 'customer' }
                ],
                urgencyLevel: 'normal'
            };

            const result = await engine.makeAutonomousDecision(context);

            expect(result).toBeDefined();
            if (result.decision.action === 'suggest_upgrade') {
                expect(result.execution.recommended_plan).toBeDefined();
            }
        });
    });

    describe('Decision Option Generation', () => {
        test('should generate multiple decision options', async () => {
            const analysis = {
                customer: { value_segment: 'high', satisfaction_level: 0.6 },
                request: { type: 'billing_inquiry', complexity: 'medium' },
                context: { sentiment: { sentiment: 'neutral', score: 0.5 } }
            };

            const options = await engine.generateDecisionOptions(analysis);

            expect(options).toBeInstanceOf(Array);
            expect(options.length).toBeGreaterThan(0);
            options.forEach(option => {
                expect(option).toHaveProperty('action');
                expect(option).toHaveProperty('rationale');
                expect(option).toHaveProperty('expected_outcome');
                expect(option).toHaveProperty('risk_level');
            });
        });

        test('should generate rule-based refund options', () => {
            const analysis = {
                request: { type: 'refund_request', amount: 75 },
                customer: { satisfaction_level: 0.5, value_segment: 'medium' }
            };

            const options = engine.generateRuleBasedOptions(analysis);

            expect(options).toBeInstanceOf(Array);
            const refundOption = options.find(opt => opt.action === 'approve_refund');
            if (refundOption) {
                expect(refundOption.business_impact).toHaveProperty('financial');
            }
        });
    });

    describe('Decision Evaluation', () => {
        test('should evaluate decision options with scores', async () => {
            const options = [
                {
                    action: 'approve_refund',
                    rationale: 'Customer satisfaction',
                    expected_outcome: 'Improved satisfaction',
                    risk_level: 'low',
                    customer_impact: 'positive',
                    business_impact: { financial: -100 }
                }
            ];
            const analysis = {
                customer: { satisfaction_level: 0.4 },
                request: { type: 'refund_request' }
            };

            const evaluated = await engine.evaluateDecisionOptions(options, analysis);

            expect(evaluated).toBeInstanceOf(Array);
            expect(evaluated[0]).toHaveProperty('scores');
            expect(evaluated[0]).toHaveProperty('confidence');
            expect(evaluated[0]).toHaveProperty('feasibility');
            expect(evaluated[0].confidence).toBeGreaterThan(0);
        });

        test('should sort options by confidence', async () => {
            const options = [
                {
                    action: 'low_confidence_action',
                    customer_impact: 'negative',
                    risk_level: 'high',
                    business_impact: {}
                },
                {
                    action: 'high_confidence_action',
                    customer_impact: 'positive',
                    risk_level: 'low',
                    business_impact: { financial: 'positive' }
                }
            ];
            const analysis = {
                customer: { satisfaction_level: 0.7 },
                request: { type: 'general_inquiry' }
            };

            const evaluated = await engine.evaluateDecisionOptions(options, analysis);

            expect(evaluated[0].confidence).toBeGreaterThanOrEqual(evaluated[1].confidence);
        });
    });

    describe('Scoring Methods', () => {
        test('should score customer satisfaction correctly', () => {
            const positiveOption = {
                customer_impact: 'positive'
            };
            const negativeOption = {
                customer_impact: 'negative'
            };
            const analysis = {
                customer: { satisfaction_level: 0.4 }
            };

            const positiveScore = engine.scoreCustomerSatisfaction(positiveOption, analysis);
            const negativeScore = engine.scoreCustomerSatisfaction(negativeOption, analysis);

            expect(positiveScore).toBeGreaterThan(negativeScore);
            expect(positiveScore).toBeLessThanOrEqual(1);
            expect(negativeScore).toBeGreaterThanOrEqual(0);
        });

        test('should score business value correctly', () => {
            const profitableOption = {
                business_impact: { 
                    financial: 'positive',
                    retention: 'high',
                    efficiency: 'high'
                }
            };
            const costlyOption = {
                business_impact: { 
                    financial: -500,
                    retention: 'low'
                }
            };
            const analysis = {};

            const profitableScore = engine.scoreBusinessValue(profitableOption, analysis);
            const costlyScore = engine.scoreBusinessValue(costlyOption, analysis);

            expect(profitableScore).toBeGreaterThan(costlyScore);
        });

        test('should score risk mitigation correctly', () => {
            const lowRiskOption = { risk_level: 'low' };
            const highRiskOption = { risk_level: 'high' };
            const analysis = {};

            const lowRiskScore = engine.scoreRiskMitigation(lowRiskOption, analysis);
            const highRiskScore = engine.scoreRiskMitigation(highRiskOption, analysis);

            expect(lowRiskScore).toBeGreaterThan(highRiskScore);
        });
    });

    describe('Autonomous Action Execution', () => {
        test('should execute refund processing', async () => {
            const decision = {
                action: 'approve_refund',
                parameters: { amount: 100, reason: 'customer_satisfaction' }
            };
            const context = { customerId: 'test_customer' };

            const result = await engine.executeAutonomousAction(decision, context);

            expect(result.status).toBe('completed');
            expect(result.action).toBe('refund_processed');
            expect(result.amount).toBe(100);
            expect(result.transaction_id).toMatch(/^REF_/);
        });

        test('should execute upgrade suggestions', async () => {
            const decision = {
                action: 'suggest_upgrade',
                parameters: { 
                    plan: 'premium',
                    benefits: ['advanced_analytics', 'priority_support']
                }
            };
            const context = { customerId: 'test_customer' };

            const result = await engine.executeAutonomousAction(decision, context);

            expect(result.status).toBe('completed');
            expect(result.action).toBe('upgrade_suggested');
            expect(result.recommended_plan).toBe('premium');
            expect(result.discount_offered).toBeDefined();
        });

        test('should execute automated resolution', async () => {
            const decision = {
                action: 'automated_resolution',
                parameters: { 
                    solution: {
                        type: 'password_reset',
                        steps: ['Click forgot password', 'Check email', 'Follow link'],
                        time: '5 minutes'
                    }
                }
            };
            const context = { customerId: 'test_customer' };

            const result = await engine.executeAutonomousAction(decision, context);

            expect(result.status).toBe('completed');
            expect(result.action).toBe('solution_provided');
            expect(result.solution_type).toBe('password_reset');
            expect(result.steps).toBeDefined();
        });
    });

    describe('Escalation Handling', () => {
        test('should escalate to human with proper context', async () => {
            const decision = {
                action: 'escalate',
                reason: 'insufficient_confidence',
                confidence: 0.4
            };
            const context = {
                customerId: 'test_customer',
                requestType: 'complex_issue',
                conversationHistory: []
            };

            const result = await engine.escalateToHuman(decision, context);

            expect(result.status).toBe('escalated');
            expect(result.escalation_id).toMatch(/^ESC_/);
            expect(result.assigned_to).toBe('human_agent');
            expect(result.context_provided).toBe(true);
        });

        test('should determine escalation urgency correctly', () => {
            const highUrgencyContext = { urgencyLevel: 'high' };
            const lowConfidenceDecision = { confidence: 0.2 };
            const normalContext = { urgencyLevel: 'normal' };
            const normalDecision = { confidence: 0.6 };

            const highUrgency = engine.determineEscalationUrgency(lowConfidenceDecision, highUrgencyContext);
            const normalUrgency = engine.determineEscalationUrgency(normalDecision, normalContext);

            expect(highUrgency).toBe('high');
            expect(normalUrgency).toBe('normal');
        });
    });

    describe('Performance Metrics', () => {
        test('should track decision history', async () => {
            const context = {
                customerId: 'test_customer_metrics',
                requestType: 'simple_inquiry',
                requestData: { question: 'How do I reset my password?' },
                customerProfile: { satisfaction_score: 0.7 },
                conversationHistory: []
            };

            await engine.makeAutonomousDecision(context);
            const history = engine.getDecisionHistory('test_customer_metrics');

            expect(history).toBeInstanceOf(Array);
            expect(history.length).toBeGreaterThan(0);
            expect(history[0]).toHaveProperty('customer_id');
            expect(history[0]).toHaveProperty('decision');
            expect(history[0]).toHaveProperty('timestamp');
        });

        test('should calculate performance metrics', async () => {
            // Make a few decisions to populate metrics
            const contexts = [
                {
                    customerId: 'customer1',
                    requestType: 'simple_request',
                    requestData: {},
                    customerProfile: { satisfaction_score: 0.8 },
                    conversationHistory: []
                },
                {
                    customerId: 'customer2',
                    requestType: 'complex_request',
                    requestData: { description: 'Very complex issue requiring human expertise' },
                    customerProfile: { satisfaction_score: 0.3 },
                    conversationHistory: []
                }
            ];

            for (const context of contexts) {
                await engine.makeAutonomousDecision(context);
            }

            const metrics = engine.getPerformanceMetrics();

            expect(metrics).toHaveProperty('total_decisions');
            expect(metrics).toHaveProperty('success_rate');
            expect(metrics).toHaveProperty('autonomous_rate');
            expect(metrics).toHaveProperty('average_confidence');
            expect(metrics.total_decisions).toBeGreaterThan(0);
        });
    });

    describe('Configuration Management', () => {
        test('should update confidence thresholds', () => {
            const newThresholds = {
                refund_request: 0.9,
                technical_issue: 0.8
            };

            engine.updateConfidenceThresholds(newThresholds);

            expect(engine.getRequiredConfidence('refund_request')).toBe(0.9);
            expect(engine.getRequiredConfidence('technical_issue')).toBe(0.8);
        });

        test('should get required confidence for different request types', () => {
            const refundConfidence = engine.getRequiredConfidence('refund_request');
            const billingConfidence = engine.getRequiredConfidence('billing_inquiry');
            const generalConfidence = engine.getRequiredConfidence('unknown_type');

            expect(refundConfidence).toBeGreaterThan(0);
            expect(billingConfidence).toBeGreaterThan(0);
            expect(generalConfidence).toBe(0.75); // Default
        });
    });

    describe('Error Handling', () => {
        test('should handle analysis errors gracefully', async () => {
            const invalidContext = {
                customerId: null,
                requestType: undefined,
                requestData: null
            };

            const result = await engine.makeAutonomousDecision(invalidContext);

            expect(result.decision.action).toBe('escalate');
            expect(result.decision.reason).toBe('analysis_failed');
            expect(result.autonomous).toBe(false);
        });

        test('should handle unknown autonomous actions', async () => {
            const decision = {
                action: 'unknown_action',
                parameters: {}
            };
            const context = { customerId: 'test' };

            await expect(engine.executeAutonomousAction(decision, context))
                .rejects.toThrow('Unknown autonomous action: unknown_action');
        });
    });

    describe('Event Emission', () => {
        test('should emit escalation_required event', async () => {
            let eventEmitted = false;
            engine.on('escalation_required', (data) => {
                eventEmitted = true;
                expect(data).toHaveProperty('reason');
                expect(data).toHaveProperty('customer_id');
                expect(data).toHaveProperty('urgency');
            });

            const decision = { action: 'escalate', reason: 'test_escalation' };
            const context = { customerId: 'test_customer', requestType: 'test' };

            await engine.escalateToHuman(decision, context);
            expect(eventEmitted).toBe(true);
        });

        test('should emit decision_executed event', async () => {
            let eventEmitted = false;
            engine.on('decision_executed', (data) => {
                eventEmitted = true;
                expect(data).toHaveProperty('decision');
                expect(data).toHaveProperty('result');
                expect(data).toHaveProperty('timestamp');
            });

            const decision = { action: 'approve_refund', parameters: { amount: 50 } };
            const result = { status: 'completed' };
            const context = { customerId: 'test' };

            engine.monitorExecution(decision, result, context);
            expect(eventEmitted).toBe(true);
        });
    });
});
