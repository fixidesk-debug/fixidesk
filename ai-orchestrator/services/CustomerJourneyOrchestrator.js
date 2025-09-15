const AdvancedGeminiAI = require('./AdvancedGeminiAI');
const NextBestActionEngine = require('./NextBestActionEngine');
const SentimentAnalysisEngine = require('./SentimentAnalysisEngine');
const PredictiveAnalyticsEngine = require('./PredictiveAnalyticsEngine');

class CustomerJourneyOrchestrator {
    constructor(geminiApiKey) {
        this.geminiAI = new AdvancedGeminiAI(geminiApiKey);
        this.nextBestActionEngine = new NextBestActionEngine(geminiApiKey);
        this.sentimentEngine = new SentimentAnalysisEngine(geminiApiKey);
        this.predictiveEngine = new PredictiveAnalyticsEngine(geminiApiKey);
        
        // Journey templates and configurations
        this.journeyTemplates = {
            onboarding: {
                name: 'Customer Onboarding',
                stages: ['welcome', 'setup', 'training', 'first_value', 'adoption'],
                duration: 30, // days
                triggers: ['new_customer', 'trial_started'],
                success_metrics: ['feature_adoption', 'engagement_score', 'satisfaction']
            },
            retention: {
                name: 'Customer Retention',
                stages: ['health_check', 'intervention', 'value_reinforcement', 'loyalty_building'],
                duration: 90,
                triggers: ['churn_risk_high', 'engagement_declining', 'support_escalation'],
                success_metrics: ['churn_prevention', 'engagement_recovery', 'satisfaction_improvement']
            },
            expansion: {
                name: 'Account Expansion',
                stages: ['opportunity_identification', 'needs_assessment', 'solution_presentation', 'negotiation', 'implementation'],
                duration: 60,
                triggers: ['usage_growth', 'success_milestone', 'positive_feedback'],
                success_metrics: ['revenue_growth', 'feature_adoption', 'account_expansion']
            },
            recovery: {
                name: 'Service Recovery',
                stages: ['issue_acknowledgment', 'root_cause_analysis', 'solution_implementation', 'relationship_repair', 'prevention_measures'],
                duration: 14,
                triggers: ['negative_feedback', 'service_failure', 'escalation'],
                success_metrics: ['issue_resolution', 'satisfaction_recovery', 'trust_rebuilding']
            },
            advocacy: {
                name: 'Customer Advocacy',
                stages: ['satisfaction_confirmation', 'advocacy_invitation', 'content_creation', 'amplification'],
                duration: 45,
                triggers: ['high_satisfaction', 'success_story', 'milestone_achievement'],
                success_metrics: ['referrals_generated', 'testimonials_created', 'case_studies']
            }
        };

        // Active journeys storage
        this.activeJourneys = new Map();
        this.journeyHistory = new Map();
        
        // Decision rules and conditions
        this.decisionRules = {
            stage_progression: {
                automatic: ['time_based', 'action_completed', 'metric_threshold'],
                manual: ['complex_decision', 'high_value_customer', 'escalation_required']
            },
            intervention_triggers: {
                immediate: ['negative_sentiment', 'churn_risk_critical', 'escalation'],
                scheduled: ['health_check', 'milestone_review', 'periodic_touchpoint'],
                conditional: ['behavior_change', 'usage_pattern', 'engagement_drop']
            }
        };
    }

    async orchestrateCustomerJourney(customerId, context) {
        try {
            // Analyze customer state and determine appropriate journey
            const journeyRecommendation = await this.recommendJourney(customerId, context);
            
            // Check if customer is already in a journey
            const existingJourney = this.activeJourneys.get(customerId);
            
            if (existingJourney) {
                // Evaluate if journey change is needed
                const journeyEvaluation = await this.evaluateJourneyChange(existingJourney, journeyRecommendation, context);
                
                if (journeyEvaluation.shouldChange) {
                    await this.transitionJourney(customerId, existingJourney, journeyRecommendation);
                } else {
                    // Continue current journey with potential adjustments
                    await this.progressJourney(customerId, existingJourney, context);
                }
            } else {
                // Start new journey
                await this.initiateJourney(customerId, journeyRecommendation, context);
            }

            // Generate orchestrated actions for current stage
            const orchestratedActions = await this.generateOrchestratedActions(customerId, context);
            
            // Create execution timeline
            const executionTimeline = await this.createExecutionTimeline(customerId, orchestratedActions);
            
            // Set up monitoring and checkpoints
            const monitoringPlan = this.setupJourneyMonitoring(customerId);
            
            return {
                customerId,
                currentJourney: this.activeJourneys.get(customerId),
                orchestratedActions,
                executionTimeline,
                monitoringPlan,
                nextCheckpoint: this.calculateNextCheckpoint(customerId),
                journeyInsights: await this.generateJourneyInsights(customerId, context)
            };
            
        } catch (error) {
            console.error('Error orchestrating customer journey:', error);
            return this.getFallbackOrchestration(customerId, context);
        }
    }

    async recommendJourney(customerId, context) {
        // Analyze customer signals and context
        const customerAnalysis = await this.analyzeCustomerForJourney(customerId, context);
        
        // Score journey templates based on customer state
        const journeyScores = await this.scoreJourneyTemplates(customerAnalysis);
        
        // Select best journey with AI validation
        const recommendedJourney = await this.selectOptimalJourney(journeyScores, customerAnalysis);
        
        return recommendedJourney;
    }

    async analyzeCustomerForJourney(customerId, context) {
        const analysis = {
            customerId,
            profile: context.customerProfile || {},
            currentState: {},
            signals: [],
            history: this.journeyHistory.get(customerId) || []
        };

        try {
            // Analyze current customer state
            if (context.customerProfile) {
                analysis.currentState = {
                    lifecycle: this.determineLifecycleStage(context.customerProfile),
                    health: await this.calculateHealthScore(customerId, context),
                    engagement: await this.assessEngagementLevel(customerId, context),
                    satisfaction: await this.assessSatisfactionLevel(customerId, context),
                    risk: await this.assessRiskLevel(customerId, context),
                    opportunity: await this.assessOpportunityLevel(customerId, context)
                };
            }

            // Identify journey signals
            analysis.signals = await this.identifyJourneySignals(customerId, context);
            
            // Analyze behavioral patterns
            analysis.behaviorPatterns = await this.analyzeBehaviorPatterns(customerId, context);
            
            // Get predictive insights
            analysis.predictiveInsights = await this.getPredictiveInsights(customerId, context);
            
        } catch (error) {
            console.error('Error analyzing customer for journey:', error);
        }

        return analysis;
    }

    async scoreJourneyTemplates(customerAnalysis) {
        const scores = {};
        
        for (const [journeyType, template] of Object.entries(this.journeyTemplates)) {
            scores[journeyType] = await this.scoreJourneyTemplate(template, customerAnalysis);
        }
        
        return scores;
    }

    async scoreJourneyTemplate(template, customerAnalysis) {
        let score = 0;
        let reasoning = [];
        
        // Check trigger conditions
        const triggerScore = this.evaluateTriggerConditions(template.triggers, customerAnalysis);
        score += triggerScore.score * 0.4;
        reasoning.push(...triggerScore.reasoning);
        
        // Assess customer readiness
        const readinessScore = this.assessCustomerReadiness(template, customerAnalysis);
        score += readinessScore.score * 0.3;
        reasoning.push(...readinessScore.reasoning);
        
        // Evaluate timing appropriateness
        const timingScore = this.evaluateTimingAppropriateness(template, customerAnalysis);
        score += timingScore.score * 0.2;
        reasoning.push(...timingScore.reasoning);
        
        // Consider resource availability
        const resourceScore = this.evaluateResourceAvailability(template, customerAnalysis);
        score += resourceScore.score * 0.1;
        reasoning.push(...resourceScore.reasoning);
        
        return {
            score: Math.min(1.0, score),
            reasoning,
            confidence: this.calculateConfidence(score, reasoning.length),
            template
        };
    }

    async selectOptimalJourney(journeyScores, customerAnalysis) {
        // Sort journeys by score
        const sortedJourneys = Object.entries(journeyScores)
            .sort(([,a], [,b]) => b.score - a.score);
        
        const topJourney = sortedJourneys[0];
        
        // AI validation of journey selection
        const aiValidation = await this.validateJourneySelection(topJourney, customerAnalysis);
        
        if (aiValidation.approved) {
            return {
                type: topJourney[0],
                template: topJourney[1].template,
                score: topJourney[1].score,
                reasoning: topJourney[1].reasoning,
                aiValidation,
                customizations: await this.generateJourneyCustomizations(topJourney[1].template, customerAnalysis)
            };
        } else {
            // Use AI-recommended alternative or fallback
            return aiValidation.alternative || this.getFallbackJourney(customerAnalysis);
        }
    }

    async initiateJourney(customerId, journeyRecommendation, context) {
        const journey = {
            id: this.generateJourneyId(),
            customerId,
            type: journeyRecommendation.type,
            template: journeyRecommendation.template,
            currentStage: journeyRecommendation.template.stages[0],
            stageIndex: 0,
            startedAt: new Date(),
            expectedCompletionAt: new Date(Date.now() + (journeyRecommendation.template.duration * 24 * 60 * 60 * 1000)),
            customizations: journeyRecommendation.customizations,
            context: context,
            progress: {
                stagesCompleted: 0,
                totalStages: journeyRecommendation.template.stages.length,
                completionPercentage: 0,
                milestones: [],
                actions: []
            },
            metrics: {
                engagementScore: 0,
                satisfactionScore: 0,
                progressScore: 0,
                riskScore: 0
            },
            checkpoints: this.generateCheckpoints(journeyRecommendation.template),
            status: 'active'
        };

        // Store active journey
        this.activeJourneys.set(customerId, journey);
        
        // Generate initial stage actions
        const initialActions = await this.generateStageActions(journey, context);
        journey.progress.actions = initialActions;
        
        // Log journey initiation
        this.logJourneyEvent(customerId, 'journey_initiated', {
            journeyType: journey.type,
            initialStage: journey.currentStage,
            expectedDuration: journey.template.duration
        });
        
        return journey;
    }

    async progressJourney(customerId, journey, context) {
        // Evaluate current stage completion
        const stageEvaluation = await this.evaluateStageCompletion(journey, context);
        
        if (stageEvaluation.completed) {
            // Move to next stage
            await this.advanceToNextStage(customerId, journey, context);
        } else {
            // Update current stage actions
            await this.updateStageActions(customerId, journey, context);
        }
        
        // Update journey metrics
        await this.updateJourneyMetrics(customerId, journey, context);
        
        // Check for intervention needs
        const interventionCheck = await this.checkInterventionNeeds(journey, context);
        if (interventionCheck.needed) {
            await this.triggerJourneyIntervention(customerId, journey, interventionCheck);
        }
        
        return journey;
    }

    async generateOrchestratedActions(customerId, context) {
        const journey = this.activeJourneys.get(customerId);
        if (!journey) {
            return await this.generateStandaloneActions(customerId, context);
        }
        
        // Get stage-specific actions
        const stageActions = await this.generateStageActions(journey, context);
        
        // Get next best actions from NBA engine
        const nbaRecommendation = await this.nextBestActionEngine.recommendNextBestAction(customerId, context);
        
        // Orchestrate and prioritize actions
        const orchestratedActions = await this.orchestrateActions(stageActions, nbaRecommendation, journey, context);
        
        return orchestratedActions;
    }

    async generateStageActions(journey, context) {
        const currentStage = journey.currentStage;
        const stageConfig = this.getStageConfiguration(journey.type, currentStage);
        
        const actions = [];
        
        // Generate rule-based stage actions
        const ruleBasedActions = this.generateRuleBasedStageActions(stageConfig, journey, context);
        actions.push(...ruleBasedActions);
        
        // Generate AI-powered stage actions
        try {
            const aiActions = await this.generateAIStageActions(stageConfig, journey, context);
            actions.push(...aiActions);
        } catch (error) {
            console.error('Error generating AI stage actions:', error);
        }
        
        // Customize actions based on customer profile
        const customizedActions = await this.customizeActionsForCustomer(actions, journey, context);
        
        return customizedActions;
    }

    async orchestrateActions(stageActions, nbaRecommendation, journey, context) {
        // Combine and prioritize actions
        const allActions = [
            ...stageActions,
            nbaRecommendation.recommendedAction,
            ...nbaRecommendation.alternativeActions
        ];
        
        // Remove duplicates and conflicts
        const deduplicatedActions = this.deduplicateActions(allActions);
        
        // Score actions in journey context
        const scoredActions = await this.scoreActionsInJourneyContext(deduplicatedActions, journey, context);
        
        // Create execution sequence
        const executionSequence = this.createActionExecutionSequence(scoredActions, journey);
        
        // Add journey-specific orchestration
        const orchestratedActions = await this.addJourneyOrchestration(executionSequence, journey, context);
        
        return orchestratedActions;
    }

    async createExecutionTimeline(customerId, orchestratedActions) {
        const timeline = {
            customerId,
            totalDuration: 0,
            phases: [],
            dependencies: [],
            checkpoints: [],
            contingencies: []
        };
        
        // Group actions by timing and dependencies
        const actionGroups = this.groupActionsByTiming(orchestratedActions);
        
        // Create timeline phases
        for (const [timing, actions] of Object.entries(actionGroups)) {
            const phase = {
                timing,
                actions,
                duration: this.calculatePhaseDuration(actions),
                dependencies: this.identifyPhaseDependencies(actions),
                resources: this.identifyPhaseResources(actions)
            };
            
            timeline.phases.push(phase);
            timeline.totalDuration += phase.duration;
        }
        
        // Add monitoring checkpoints
        timeline.checkpoints = this.generateTimelineCheckpoints(timeline.phases);
        
        // Add contingency plans
        timeline.contingencies = this.generateTimelineContingencies(timeline.phases);
        
        return timeline;
    }

    setupJourneyMonitoring(customerId) {
        const journey = this.activeJourneys.get(customerId);
        
        return {
            customerId,
            journeyId: journey.id,
            monitoringFrequency: this.determineMonitoringFrequency(journey),
            keyMetrics: this.defineKeyMetrics(journey),
            alertThresholds: this.defineAlertThresholds(journey),
            escalationRules: this.defineEscalationRules(journey),
            reportingSchedule: this.defineReportingSchedule(journey),
            automatedChecks: this.setupAutomatedChecks(journey)
        };
    }

    async generateJourneyInsights(customerId, context) {
        const journey = this.activeJourneys.get(customerId);
        const history = this.journeyHistory.get(customerId) || [];
        
        const insights = {
            currentJourneyHealth: await this.assessJourneyHealth(journey, context),
            progressPrediction: await this.predictJourneyProgress(journey, context),
            riskFactors: await this.identifyJourneyRisks(journey, context),
            optimizationOpportunities: await this.identifyOptimizationOpportunities(journey, context),
            benchmarkComparison: await this.compareWithBenchmarks(journey, context),
            historicalPatterns: this.analyzeHistoricalPatterns(history),
            aiRecommendations: await this.getAIJourneyRecommendations(journey, context)
        };
        
        return insights;
    }

    // Utility methods for journey management
    evaluateTriggerConditions(triggers, customerAnalysis) {
        let score = 0;
        const reasoning = [];
        
        for (const trigger of triggers) {
            const triggerEvaluation = this.evaluateSpecificTrigger(trigger, customerAnalysis);
            score += triggerEvaluation.score;
            if (triggerEvaluation.matched) {
                reasoning.push(`Trigger matched: ${trigger}`);
            }
        }
        
        return {
            score: Math.min(1.0, score / triggers.length),
            reasoning
        };
    }

    evaluateSpecificTrigger(trigger, customerAnalysis) {
        const triggerMap = {
            'new_customer': () => this.isNewCustomer(customerAnalysis),
            'churn_risk_high': () => this.hasHighChurnRisk(customerAnalysis),
            'engagement_declining': () => this.hasDeciningEngagement(customerAnalysis),
            'usage_growth': () => this.hasUsageGrowth(customerAnalysis),
            'negative_feedback': () => this.hasNegativeFeedback(customerAnalysis),
            'high_satisfaction': () => this.hasHighSatisfaction(customerAnalysis)
        };
        
        const evaluator = triggerMap[trigger];
        if (evaluator) {
            return evaluator();
        }
        
        return { score: 0, matched: false };
    }

    generateJourneyId() {
        return `journey_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    logJourneyEvent(customerId, eventType, data) {
        console.log(`Journey Event [${customerId}]: ${eventType}`, data);
        // In production, this would log to a proper logging system
    }

    getFallbackOrchestration(customerId, context) {
        return {
            customerId,
            currentJourney: null,
            orchestratedActions: [{
                action: 'general_engagement',
                category: 'engagement',
                priority: 'medium',
                reasoning: 'Fallback orchestration due to system error',
                channel: 'email',
                timing: 'within_day'
            }],
            executionTimeline: {
                totalDuration: 1440, // 1 day
                phases: [{
                    timing: 'within_day',
                    actions: ['general_engagement'],
                    duration: 1440
                }]
            },
            confidence: 0.3
        };
    }
}

module.exports = CustomerJourneyOrchestrator;
