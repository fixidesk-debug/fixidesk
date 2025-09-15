const EventEmitter = require('events');
const AdvancedGeminiAI = require('./AdvancedGeminiAI');
const CustomerJourneyOrchestrator = require('./CustomerJourneyOrchestrator');
const NextBestActionEngine = require('./NextBestActionEngine');
const SentimentAnalysisEngine = require('./SentimentAnalysisEngine');

class RealTimeDecisionEngine extends EventEmitter {
    constructor(geminiApiKey) {
        super();
        this.geminiAI = new AdvancedGeminiAI(geminiApiKey);
        this.journeyOrchestrator = new CustomerJourneyOrchestrator(geminiApiKey);
        this.nextBestActionEngine = new NextBestActionEngine(geminiApiKey);
        this.sentimentEngine = new SentimentAnalysisEngine(geminiApiKey);
        
        // Decision engine configuration
        this.config = {
            decisionTimeout: 5000, // 5 seconds max for decision
            batchSize: 10, // Process up to 10 events in batch
            priorityThresholds: {
                critical: 0.9,
                high: 0.7,
                medium: 0.5,
                low: 0.3
            },
            confidenceThreshold: 0.6,
            escalationThreshold: 0.8
        };
        
        // Event processing queues
        this.eventQueue = [];
        this.processingQueue = [];
        this.decisionHistory = new Map();
        
        // Real-time context store
        this.customerContexts = new Map();
        this.activeDecisions = new Map();
        
        // Decision rules and patterns
        this.decisionRules = {
            immediate: [
                'customer_escalation',
                'service_failure',
                'security_alert',
                'payment_failure',
                'critical_bug_report'
            ],
            urgent: [
                'negative_sentiment_spike',
                'churn_risk_increase',
                'competitor_mention',
                'cancellation_request',
                'high_value_customer_issue'
            ],
            scheduled: [
                'periodic_health_check',
                'milestone_reached',
                'campaign_trigger',
                'renewal_approaching',
                'usage_threshold'
            ]
        };
        
        // Start event processing
        this.startEventProcessing();
        
        // Set up monitoring
        this.setupMonitoring();
    }

    async processEvent(event) {
        try {
            // Validate and enrich event
            const enrichedEvent = await this.enrichEvent(event);
            
            // Determine event priority and urgency
            const eventAnalysis = await this.analyzeEvent(enrichedEvent);
            
            // Make real-time decision
            const decision = await this.makeRealTimeDecision(enrichedEvent, eventAnalysis);
            
            // Execute decision if confidence is high enough
            if (decision.confidence >= this.config.confidenceThreshold) {
                await this.executeDecision(decision);
            } else {
                // Queue for human review or additional processing
                await this.queueForReview(decision);
            }
            
            // Emit decision event
            this.emit('decision_made', {
                event: enrichedEvent,
                decision,
                timestamp: new Date()
            });
            
            // Update context and learning
            await this.updateContextAndLearning(enrichedEvent, decision);
            
            return decision;
            
        } catch (error) {
            console.error('Error processing event:', error);
            this.emit('processing_error', { event, error });
            return this.getFallbackDecision(event);
        }
    }

    async enrichEvent(event) {
        const enriched = {
            ...event,
            timestamp: event.timestamp || new Date(),
            id: event.id || this.generateEventId(),
            enrichments: {}
        };
        
        try {
            // Add customer context
            if (event.customerId) {
                enriched.enrichments.customerContext = await this.getCustomerContext(event.customerId);
            }
            
            // Add historical context
            enriched.enrichments.historicalContext = await this.getHistoricalContext(event);
            
            // Add real-time signals
            enriched.enrichments.realtimeSignals = await this.gatherRealtimeSignals(event);
            
            // Add sentiment analysis if text content
            if (event.content || event.message) {
                const text = event.content || event.message;
                enriched.enrichments.sentiment = await this.sentimentEngine.analyzeSentimentAndEmotion(text, event);
            }
            
            // Add journey context
            if (event.customerId) {
                enriched.enrichments.journeyContext = await this.getJourneyContext(event.customerId);
            }
            
        } catch (error) {
            console.error('Error enriching event:', error);
        }
        
        return enriched;
    }

    async analyzeEvent(event) {
        const analysis = {
            priority: 'medium',
            urgency: 'normal',
            category: 'general',
            riskLevel: 'low',
            opportunityLevel: 'medium',
            actionRequired: false,
            escalationNeeded: false,
            reasoning: []
        };
        
        try {
            // Analyze event type and content
            analysis.category = this.categorizeEvent(event);
            
            // Determine priority based on rules
            analysis.priority = this.determinePriority(event);
            
            // Assess urgency
            analysis.urgency = this.assessUrgency(event);
            
            // Evaluate risk factors
            analysis.riskLevel = await this.evaluateRisk(event);
            
            // Identify opportunities
            analysis.opportunityLevel = await this.identifyOpportunities(event);
            
            // Check if action is required
            analysis.actionRequired = this.requiresAction(event, analysis);
            
            // Determine if escalation is needed
            analysis.escalationNeeded = this.requiresEscalation(event, analysis);
            
            // Get AI analysis
            const aiAnalysis = await this.getAIEventAnalysis(event);
            analysis.aiInsights = aiAnalysis;
            
        } catch (error) {
            console.error('Error analyzing event:', error);
        }
        
        return analysis;
    }

    async makeRealTimeDecision(event, analysis) {
        const decisionContext = {
            event,
            analysis,
            timestamp: new Date(),
            decisionId: this.generateDecisionId()
        };
        
        try {
            // Get multiple decision approaches
            const approaches = await Promise.all([
                this.getRuleBasedDecision(decisionContext),
                this.getAIDecision(decisionContext),
                this.getJourneyBasedDecision(decisionContext),
                this.getPatternBasedDecision(decisionContext)
            ]);
            
            // Synthesize decisions
            const synthesizedDecision = await this.synthesizeDecisions(approaches, decisionContext);
            
            // Validate decision
            const validatedDecision = await this.validateDecision(synthesizedDecision, decisionContext);
            
            // Add execution plan
            validatedDecision.executionPlan = await this.createExecutionPlan(validatedDecision, decisionContext);
            
            // Store decision
            this.activeDecisions.set(validatedDecision.id, validatedDecision);
            
            return validatedDecision;
            
        } catch (error) {
            console.error('Error making real-time decision:', error);
            return this.getFallbackDecision(event);
        }
    }

    async getRuleBasedDecision(decisionContext) {
        const { event, analysis } = decisionContext;
        
        const decision = {
            type: 'rule_based',
            confidence: 0.7,
            actions: [],
            reasoning: []
        };
        
        // Apply priority-based rules
        if (analysis.priority === 'critical') {
            decision.actions.push({
                action: 'immediate_escalation',
                channel: 'phone',
                timing: 'immediate',
                assignee: 'senior_agent'
            });
            decision.reasoning.push('Critical priority requires immediate escalation');
        }
        
        // Apply category-based rules
        if (analysis.category === 'service_failure') {
            decision.actions.push({
                action: 'service_recovery',
                channel: 'phone',
                timing: 'immediate',
                resources: ['technical_team', 'customer_success']
            });
            decision.reasoning.push('Service failure requires immediate recovery action');
        }
        
        // Apply sentiment-based rules
        if (event.enrichments?.sentiment?.sentiment === 'negative' && 
            event.enrichments.sentiment.frustrationLevel > 0.8) {
            decision.actions.push({
                action: 'empathy_response',
                channel: 'same_as_event',
                timing: 'immediate',
                tone: 'empathetic'
            });
            decision.reasoning.push('High frustration requires empathetic response');
        }
        
        // Apply customer tier rules
        if (event.enrichments?.customerContext?.tier === 'enterprise') {
            decision.actions.forEach(action => {
                action.priority = 'high';
                action.sla = 'premium';
            });
            decision.reasoning.push('Enterprise customer receives premium treatment');
        }
        
        return decision;
    }

    async getAIDecision(decisionContext) {
        const { event, analysis } = decisionContext;
        
        const prompt = `Make a real-time decision for this customer event:

EVENT DETAILS:
- Type: ${event.type}
- Customer ID: ${event.customerId}
- Content: ${event.content || event.message || 'N/A'}
- Channel: ${event.channel}
- Timestamp: ${event.timestamp}

ANALYSIS:
- Priority: ${analysis.priority}
- Urgency: ${analysis.urgency}
- Category: ${analysis.category}
- Risk Level: ${analysis.riskLevel}
- Action Required: ${analysis.actionRequired}

CONTEXT:
- Customer Context: ${JSON.stringify(event.enrichments?.customerContext || {}, null, 2)}
- Sentiment: ${JSON.stringify(event.enrichments?.sentiment || {}, null, 2)}
- Journey Context: ${JSON.stringify(event.enrichments?.journeyContext || {}, null, 2)}

Provide a real-time decision with specific actions:

{
  "type": "ai_decision",
  "confidence": 0.0,
  "actions": [
    {
      "action": "specific_action_name",
      "channel": "phone|email|chat|sms",
      "timing": "immediate|within_minutes|within_hour",
      "priority": "critical|high|medium|low",
      "assignee": "agent_type_or_specific_person",
      "message": "personalized_message_content",
      "tone": "professional|empathetic|friendly|urgent",
      "resources": ["required_resources"],
      "expectedOutcome": "expected_result"
    }
  ],
  "reasoning": ["reason1", "reason2"],
  "riskMitigation": ["risk1_mitigation", "risk2_mitigation"],
  "successMetrics": ["metric1", "metric2"],
  "fallbackActions": ["fallback1", "fallback2"],
  "escalationTriggers": ["trigger1", "trigger2"]
}`;

        try {
            const result = await this.geminiAI.model.generateContent(prompt);
            const response = result.response.text();
            
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
        } catch (error) {
            console.error('Error getting AI decision:', error);
        }
        
        return {
            type: 'ai_decision',
            confidence: 0.3,
            actions: [],
            reasoning: ['AI decision failed, using fallback']
        };
    }

    async getJourneyBasedDecision(decisionContext) {
        const { event } = decisionContext;
        
        if (!event.customerId) {
            return {
                type: 'journey_based',
                confidence: 0.0,
                actions: [],
                reasoning: ['No customer ID for journey-based decision']
            };
        }
        
        try {
            // Get journey orchestration
            const orchestration = await this.journeyOrchestrator.orchestrateCustomerJourney(
                event.customerId, 
                event.enrichments?.customerContext || {}
            );
            
            return {
                type: 'journey_based',
                confidence: 0.8,
                actions: orchestration.orchestratedActions,
                reasoning: ['Actions based on customer journey orchestration'],
                journeyContext: orchestration.currentJourney,
                timeline: orchestration.executionTimeline
            };
            
        } catch (error) {
            console.error('Error getting journey-based decision:', error);
            return {
                type: 'journey_based',
                confidence: 0.0,
                actions: [],
                reasoning: ['Journey orchestration failed']
            };
        }
    }

    async getPatternBasedDecision(decisionContext) {
        const { event, analysis } = decisionContext;
        
        // Find similar historical events
        const similarEvents = await this.findSimilarEvents(event);
        
        if (similarEvents.length === 0) {
            return {
                type: 'pattern_based',
                confidence: 0.0,
                actions: [],
                reasoning: ['No similar historical events found']
            };
        }
        
        // Analyze successful patterns
        const successfulPatterns = this.analyzeSuccessfulPatterns(similarEvents);
        
        // Generate pattern-based actions
        const actions = this.generatePatternBasedActions(successfulPatterns, event);
        
        return {
            type: 'pattern_based',
            confidence: 0.6,
            actions,
            reasoning: [`Based on ${similarEvents.length} similar events`],
            patterns: successfulPatterns
        };
    }

    async synthesizeDecisions(approaches, decisionContext) {
        // Weight decisions based on confidence and context
        const weights = {
            rule_based: 0.3,
            ai_decision: 0.4,
            journey_based: 0.2,
            pattern_based: 0.1
        };
        
        // Combine actions from all approaches
        const allActions = [];
        const allReasoning = [];
        let totalConfidence = 0;
        
        for (const approach of approaches) {
            if (approach.actions && approach.actions.length > 0) {
                allActions.push(...approach.actions.map(action => ({
                    ...action,
                    source: approach.type,
                    sourceConfidence: approach.confidence
                })));
            }
            
            if (approach.reasoning) {
                allReasoning.push(...approach.reasoning);
            }
            
            totalConfidence += approach.confidence * weights[approach.type];
        }
        
        // Deduplicate and prioritize actions
        const prioritizedActions = this.prioritizeActions(allActions);
        
        // Create synthesized decision
        const synthesizedDecision = {
            id: decisionContext.decisionId,
            type: 'synthesized',
            confidence: Math.min(1.0, totalConfidence),
            actions: prioritizedActions.slice(0, 3), // Top 3 actions
            reasoning: allReasoning,
            approaches,
            timestamp: new Date(),
            event: decisionContext.event
        };
        
        return synthesizedDecision;
    }

    async executeDecision(decision) {
        try {
            // Log decision execution
            this.emit('decision_execution_started', decision);
            
            // Execute actions in parallel or sequence based on dependencies
            const executionResults = [];
            
            for (const action of decision.actions) {
                try {
                    const result = await this.executeAction(action, decision);
                    executionResults.push(result);
                } catch (error) {
                    console.error('Error executing action:', error);
                    executionResults.push({
                        action: action.action,
                        success: false,
                        error: error.message
                    });
                }
            }
            
            // Update decision with execution results
            decision.executionResults = executionResults;
            decision.executedAt = new Date();
            decision.status = 'executed';
            
            // Emit execution completed event
            this.emit('decision_execution_completed', {
                decision,
                results: executionResults
            });
            
            return decision;
            
        } catch (error) {
            console.error('Error executing decision:', error);
            decision.status = 'failed';
            decision.error = error.message;
            
            this.emit('decision_execution_failed', {
                decision,
                error
            });
            
            return decision;
        }
    }

    async executeAction(action, decision) {
        // Route action to appropriate handler
        const handlers = {
            'immediate_escalation': this.handleEscalation.bind(this),
            'service_recovery': this.handleServiceRecovery.bind(this),
            'empathy_response': this.handleEmpathyResponse.bind(this),
            'proactive_outreach': this.handleProactiveOutreach.bind(this),
            'automated_response': this.handleAutomatedResponse.bind(this)
        };
        
        const handler = handlers[action.action] || this.handleGenericAction.bind(this);
        
        return await handler(action, decision);
    }

    startEventProcessing() {
        // Process events in batches
        setInterval(() => {
            this.processBatchedEvents();
        }, 1000); // Process every second
        
        // Process high-priority events immediately
        this.on('high_priority_event', (event) => {
            this.processEvent(event);
        });
    }

    async processBatchedEvents() {
        if (this.eventQueue.length === 0) return;
        
        const batch = this.eventQueue.splice(0, this.config.batchSize);
        
        for (const event of batch) {
            try {
                await this.processEvent(event);
            } catch (error) {
                console.error('Error processing batched event:', error);
            }
        }
    }

    setupMonitoring() {
        // Monitor decision quality
        setInterval(() => {
            this.monitorDecisionQuality();
        }, 60000); // Every minute
        
        // Monitor system performance
        setInterval(() => {
            this.monitorSystemPerformance();
        }, 30000); // Every 30 seconds
    }

    // Utility methods
    generateEventId() {
        return `event_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    generateDecisionId() {
        return `decision_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    getFallbackDecision(event) {
        return {
            id: this.generateDecisionId(),
            type: 'fallback',
            confidence: 0.3,
            actions: [{
                action: 'queue_for_review',
                channel: 'internal',
                timing: 'within_hour',
                assignee: 'human_agent'
            }],
            reasoning: ['Fallback decision due to processing error'],
            timestamp: new Date(),
            event
        };
    }
}

module.exports = RealTimeDecisionEngine;
