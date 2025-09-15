const AdvancedGeminiAI = require('./AdvancedGeminiAI');
const SentimentAnalysisEngine = require('./SentimentAnalysisEngine');
const ChurnPredictionEngine = require('./ChurnPredictionEngine');
const PredictiveAnalyticsEngine = require('./PredictiveAnalyticsEngine');
const LeadScoringEngine = require('./LeadScoringEngine');

class NextBestActionEngine {
    constructor(geminiApiKey) {
        this.geminiAI = new AdvancedGeminiAI(geminiApiKey);
        this.sentimentEngine = new SentimentAnalysisEngine(geminiApiKey);
        this.churnEngine = new ChurnPredictionEngine(geminiApiKey);
        this.predictiveEngine = new PredictiveAnalyticsEngine(geminiApiKey);
        this.leadScoringEngine = new LeadScoringEngine(geminiApiKey);
        
        // Action categories and their business impact weights
        this.actionCategories = {
            retention: {
                weight: 0.30,
                actions: ['churn_prevention', 'loyalty_program', 'success_check_in', 'feature_adoption']
            },
            growth: {
                weight: 0.25,
                actions: ['upsell', 'cross_sell', 'expansion', 'referral_request']
            },
            engagement: {
                weight: 0.20,
                actions: ['content_sharing', 'webinar_invite', 'community_invite', 'feedback_request']
            },
            support: {
                weight: 0.15,
                actions: ['proactive_support', 'training_offer', 'documentation_share', 'check_in']
            },
            conversion: {
                weight: 0.10,
                actions: ['demo_scheduling', 'trial_extension', 'pricing_discussion', 'objection_handling']
            }
        };

        // Channel effectiveness by customer segment
        this.channelEffectiveness = {
            enterprise: {
                phone: 0.9,
                email: 0.7,
                in_person: 0.95,
                video_call: 0.85,
                chat: 0.4
            },
            mid_market: {
                phone: 0.8,
                email: 0.8,
                video_call: 0.9,
                chat: 0.6,
                in_person: 0.7
            },
            small_business: {
                email: 0.9,
                phone: 0.7,
                chat: 0.8,
                video_call: 0.6,
                in_person: 0.5
            },
            startup: {
                email: 0.8,
                chat: 0.9,
                phone: 0.6,
                video_call: 0.7,
                in_person: 0.4
            }
        };

        // Timing optimization rules
        this.timingRules = {
            urgent: { timeframe: 'immediate', maxDelay: 0 },
            high_priority: { timeframe: 'within_hour', maxDelay: 60 },
            medium_priority: { timeframe: 'within_day', maxDelay: 1440 },
            low_priority: { timeframe: 'within_week', maxDelay: 10080 },
            nurture: { timeframe: 'within_month', maxDelay: 43200 }
        };
    }

    async recommendNextBestAction(customerId, context) {
        try {
            // Gather comprehensive customer intelligence
            const customerIntelligence = await this.gatherCustomerIntelligence(customerId, context);
            
            // Analyze current customer state and needs
            const stateAnalysis = await this.analyzeCustomerState(customerIntelligence);
            
            // Generate action candidates using multiple approaches
            const actionCandidates = await this.generateActionCandidates(customerIntelligence, stateAnalysis);
            
            // Score and rank actions based on impact and feasibility
            const rankedActions = await this.scoreAndRankActions(actionCandidates, customerIntelligence);
            
            // Optimize timing and channel selection
            const optimizedActions = await this.optimizeActionExecution(rankedActions, customerIntelligence);
            
            // Generate execution plan with personalization
            const executionPlan = await this.createExecutionPlan(optimizedActions[0], customerIntelligence);
            
            // Create monitoring and follow-up strategy
            const monitoringPlan = this.createMonitoringPlan(optimizedActions[0], executionPlan);
            
            return {
                customerId,
                recommendedAction: optimizedActions[0],
                alternativeActions: optimizedActions.slice(1, 4),
                executionPlan,
                monitoringPlan,
                confidence: optimizedActions[0].confidence,
                expectedImpact: optimizedActions[0].expectedImpact,
                reasoning: optimizedActions[0].reasoning,
                customerIntelligence: this.sanitizeIntelligence(customerIntelligence),
                riskAssessment: await this.assessActionRisks(optimizedActions[0], customerIntelligence),
                successMetrics: this.defineSuccessMetrics(optimizedActions[0]),
                fallbackActions: this.generateFallbackActions(optimizedActions[0], customerIntelligence)
            };
        } catch (error) {
            console.error('Error recommending next best action:', error);
            return this.getFallbackRecommendation(customerId, context);
        }
    }

    async gatherCustomerIntelligence(customerId, context) {
        const intelligence = {
            customerId,
            profile: context.customerProfile || {},
            interactions: context.interactions || [],
            currentContext: context
        };

        try {
            // Get churn risk assessment
            if (context.customerProfile) {
                intelligence.churnRisk = await this.churnEngine.predictChurnRisk(customerId, context.customerProfile);
            }

            // Get CLV prediction
            if (context.customerProfile) {
                intelligence.clvPrediction = await this.predictiveEngine.predictCustomerLifetimeValue(customerId, context.customerProfile);
            }

            // Analyze recent communications for sentiment
            if (context.recentCommunications && context.recentCommunications.length > 0) {
                const recentText = context.recentCommunications.map(c => c.content).join(' ');
                intelligence.sentiment = await this.sentimentEngine.analyzeSentimentAndEmotion(recentText, context);
            }

            // Score lead if applicable
            if (context.leadData) {
                intelligence.leadScore = await this.leadScoringEngine.scoreLeadComprehensively(customerId, context.leadData);
            }

            // Analyze behavioral patterns
            intelligence.behaviorAnalysis = await this.analyzeBehavioralPatterns(context);

            // Assess opportunity factors
            intelligence.opportunities = await this.identifyOpportunities(intelligence);

            // Identify constraints and limitations
            intelligence.constraints = this.identifyConstraints(context);

        } catch (error) {
            console.error('Error gathering customer intelligence:', error);
        }

        return intelligence;
    }

    async analyzeCustomerState(intelligence) {
        const stateAnalysis = {
            lifecycle: this.determineLifecycleStage(intelligence),
            health: this.assessCustomerHealth(intelligence),
            engagement: this.assessEngagementLevel(intelligence),
            satisfaction: this.assessSatisfactionLevel(intelligence),
            urgency: this.assessUrgencyLevel(intelligence),
            opportunity: this.assessOpportunityLevel(intelligence),
            risk: this.assessRiskLevel(intelligence)
        };

        // Get AI-powered state analysis
        try {
            const aiStateAnalysis = await this.getAIStateAnalysis(intelligence);
            stateAnalysis.aiInsights = aiStateAnalysis;
        } catch (error) {
            console.error('Error getting AI state analysis:', error);
        }

        return stateAnalysis;
    }

    async generateActionCandidates(intelligence, stateAnalysis) {
        const candidates = [];

        // Rule-based action generation
        const ruleBasedActions = this.generateRuleBasedActions(intelligence, stateAnalysis);
        candidates.push(...ruleBasedActions);

        // AI-powered action generation
        try {
            const aiActions = await this.generateAIActions(intelligence, stateAnalysis);
            candidates.push(...aiActions);
        } catch (error) {
            console.error('Error generating AI actions:', error);
        }

        // Pattern-based actions from similar customers
        const patternActions = await this.generatePatternBasedActions(intelligence, stateAnalysis);
        candidates.push(...patternActions);

        // Remove duplicates and invalid actions
        return this.deduplicateAndValidateActions(candidates);
    }

    generateRuleBasedActions(intelligence, stateAnalysis) {
        const actions = [];

        // Churn prevention actions
        if (intelligence.churnRisk && intelligence.churnRisk.riskScore > 0.7) {
            actions.push({
                action: 'churn_prevention_outreach',
                category: 'retention',
                priority: 'urgent',
                reasoning: 'High churn risk detected',
                channel: 'phone',
                timing: 'immediate'
            });
        }

        // Upsell opportunities
        if (intelligence.clvPrediction && intelligence.clvPrediction.growthPotential === 'high') {
            actions.push({
                action: 'upsell_opportunity',
                category: 'growth',
                priority: 'high',
                reasoning: 'High growth potential identified',
                channel: 'email',
                timing: 'within_week'
            });
        }

        // Sentiment-based actions
        if (intelligence.sentiment) {
            if (intelligence.sentiment.sentiment === 'negative' && intelligence.sentiment.frustrationLevel > 0.7) {
                actions.push({
                    action: 'service_recovery',
                    category: 'support',
                    priority: 'urgent',
                    reasoning: 'Negative sentiment and high frustration detected',
                    channel: 'phone',
                    timing: 'immediate'
                });
            } else if (intelligence.sentiment.sentiment === 'positive' && intelligence.sentiment.satisfactionLevel > 0.8) {
                actions.push({
                    action: 'referral_request',
                    category: 'growth',
                    priority: 'medium',
                    reasoning: 'High satisfaction - good referral opportunity',
                    channel: 'email',
                    timing: 'within_week'
                });
            }
        }

        // Engagement-based actions
        if (stateAnalysis.engagement === 'low') {
            actions.push({
                action: 'engagement_revival',
                category: 'engagement',
                priority: 'medium',
                reasoning: 'Low engagement detected',
                channel: 'email',
                timing: 'within_day'
            });
        }

        // Lead scoring actions
        if (intelligence.leadScore && intelligence.leadScore.overallScore > 80) {
            actions.push({
                action: 'sales_acceleration',
                category: 'conversion',
                priority: 'high',
                reasoning: 'High-quality lead ready for conversion',
                channel: 'phone',
                timing: 'within_hour'
            });
        }

        return actions;
    }

    async generateAIActions(intelligence, stateAnalysis) {
        const prompt = `Generate next best action recommendations for this customer:

CUSTOMER INTELLIGENCE:
- Customer ID: ${intelligence.customerId}
- Lifecycle Stage: ${stateAnalysis.lifecycle}
- Health Score: ${stateAnalysis.health}/10
- Engagement Level: ${stateAnalysis.engagement}
- Satisfaction: ${stateAnalysis.satisfaction}
- Churn Risk: ${intelligence.churnRisk?.riskScore || 'Unknown'}
- CLV Prediction: ${intelligence.clvPrediction?.predictions?.clv12Month || 'Unknown'}
- Recent Sentiment: ${intelligence.sentiment?.sentiment || 'Unknown'}
- Lead Score: ${intelligence.leadScore?.overallScore || 'N/A'}

RECENT CONTEXT:
- Last Interaction: ${intelligence.interactions[0]?.type || 'None'}
- Current Issue: ${intelligence.currentContext.currentIssue || 'None'}
- Customer Tier: ${intelligence.profile.tier || 'Standard'}
- Account Value: ${intelligence.profile.monthlyValue || 'Unknown'}

BEHAVIORAL PATTERNS:
${intelligence.behaviorAnalysis ? JSON.stringify(intelligence.behaviorAnalysis, null, 2) : 'No behavioral data'}

Generate 3-5 specific, actionable recommendations with business impact:

Return JSON:
{
  "actions": [
    {
      "action": "action_name",
      "category": "retention|growth|engagement|support|conversion",
      "priority": "urgent|high|medium|low",
      "reasoning": "detailed_reasoning",
      "expectedImpact": "impact_description",
      "channel": "phone|email|chat|video_call|in_person",
      "timing": "immediate|within_hour|within_day|within_week",
      "personalization": {
        "message": "personalized_message",
        "tone": "professional|friendly|empathetic|enthusiastic",
        "approach": "approach_strategy"
      },
      "successProbability": 0.0,
      "businessImpact": 0.0,
      "effort": "low|medium|high",
      "resources": ["resource1", "resource2"]
    }
  ],
  "strategicInsights": ["insight1", "insight2"],
  "riskConsiderations": ["risk1", "risk2"],
  "opportunityFactors": ["opportunity1", "opportunity2"]
}`;

        try {
            const result = await this.geminiAI.model.generateContent(prompt);
            const response = result.response.text();
            
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                const aiResponse = JSON.parse(jsonMatch[0]);
                return aiResponse.actions || [];
            }
        } catch (error) {
            console.error('Error generating AI actions:', error);
        }

        return [];
    }

    async scoreAndRankActions(actions, intelligence) {
        const scoredActions = [];

        for (const action of actions) {
            const score = await this.scoreAction(action, intelligence);
            scoredActions.push({
                ...action,
                ...score
            });
        }

        // Sort by composite score (impact * probability - effort)
        return scoredActions.sort((a, b) => {
            const scoreA = (a.businessImpact * a.successProbability) - (a.effortScore * 0.3);
            const scoreB = (b.businessImpact * b.successProbability) - (b.effortScore * 0.3);
            return scoreB - scoreA;
        });
    }

    async scoreAction(action, intelligence) {
        // Calculate business impact score
        const businessImpact = this.calculateBusinessImpact(action, intelligence);
        
        // Calculate success probability
        const successProbability = this.calculateSuccessProbability(action, intelligence);
        
        // Calculate effort score
        const effortScore = this.calculateEffortScore(action, intelligence);
        
        // Calculate timing appropriateness
        const timingScore = this.calculateTimingScore(action, intelligence);
        
        // Calculate channel effectiveness
        const channelScore = this.calculateChannelEffectiveness(action, intelligence);
        
        // Calculate overall confidence
        const confidence = (successProbability + timingScore + channelScore) / 3;
        
        return {
            businessImpact,
            successProbability,
            effortScore,
            timingScore,
            channelScore,
            confidence,
            compositeScore: (businessImpact * successProbability * timingScore * channelScore) - (effortScore * 0.2)
        };
    }

    async optimizeActionExecution(rankedActions, intelligence) {
        const optimizedActions = [];

        for (const action of rankedActions.slice(0, 5)) {
            const optimized = await this.optimizeIndividualAction(action, intelligence);
            optimizedActions.push(optimized);
        }

        return optimizedActions;
    }

    async optimizeIndividualAction(action, intelligence) {
        // Optimize timing
        const optimalTiming = this.optimizeTiming(action, intelligence);
        
        // Optimize channel selection
        const optimalChannel = this.optimizeChannel(action, intelligence);
        
        // Generate personalization
        const personalization = await this.generatePersonalization(action, intelligence);
        
        // Create execution sequence
        const executionSequence = this.createExecutionSequence(action, intelligence);
        
        return {
            ...action,
            timing: optimalTiming,
            channel: optimalChannel,
            personalization,
            executionSequence,
            optimizationApplied: true
        };
    }

    async createExecutionPlan(action, intelligence) {
        return {
            action: action.action,
            timeline: {
                preparation: this.calculatePreparationTime(action),
                execution: this.calculateExecutionTime(action),
                followUp: this.calculateFollowUpTime(action)
            },
            resources: {
                personnel: this.identifyRequiredPersonnel(action),
                tools: this.identifyRequiredTools(action),
                content: await this.generateRequiredContent(action, intelligence)
            },
            steps: this.generateExecutionSteps(action, intelligence),
            contingencies: this.generateContingencyPlans(action),
            successCriteria: this.defineSuccessCriteria(action),
            escalationPath: this.defineEscalationPath(action)
        };
    }

    createMonitoringPlan(action, executionPlan) {
        return {
            metrics: this.defineMonitoringMetrics(action),
            checkpoints: this.defineCheckpoints(executionPlan),
            alerts: this.defineAlerts(action),
            reportingSchedule: this.defineReportingSchedule(action),
            adjustmentTriggers: this.defineAdjustmentTriggers(action),
            successThresholds: this.defineSuccessThresholds(action)
        };
    }

    // Utility methods for scoring and optimization
    calculateBusinessImpact(action, intelligence) {
        let impact = 0.5; // Base impact
        
        // Category-based impact
        const categoryWeight = this.actionCategories[action.category]?.weight || 0.1;
        impact += categoryWeight;
        
        // Customer value multiplier
        const customerValue = intelligence.profile.monthlyValue || 100;
        const valueMultiplier = Math.min(2.0, customerValue / 1000);
        impact *= valueMultiplier;
        
        // Urgency multiplier
        if (action.priority === 'urgent') impact *= 1.5;
        else if (action.priority === 'high') impact *= 1.3;
        else if (action.priority === 'medium') impact *= 1.1;
        
        return Math.min(1.0, impact);
    }

    calculateSuccessProbability(action, intelligence) {
        let probability = 0.6; // Base probability
        
        // Adjust based on customer health
        if (intelligence.stateAnalysis?.health > 8) probability += 0.2;
        else if (intelligence.stateAnalysis?.health < 5) probability -= 0.2;
        
        // Adjust based on engagement
        if (intelligence.stateAnalysis?.engagement === 'high') probability += 0.15;
        else if (intelligence.stateAnalysis?.engagement === 'low') probability -= 0.15;
        
        // Adjust based on sentiment
        if (intelligence.sentiment?.sentiment === 'positive') probability += 0.1;
        else if (intelligence.sentiment?.sentiment === 'negative') probability -= 0.1;
        
        return Math.max(0.1, Math.min(1.0, probability));
    }

    calculateEffortScore(action, intelligence) {
        const effortMap = {
            'low': 0.2,
            'medium': 0.5,
            'high': 0.8
        };
        
        return effortMap[action.effort] || 0.5;
    }

    optimizeTiming(action, intelligence) {
        // Consider customer timezone, business hours, and urgency
        const urgencyTiming = this.timingRules[action.priority] || this.timingRules.medium_priority;
        
        // Adjust for customer preferences
        if (intelligence.profile.preferredContactTime) {
            return {
                ...urgencyTiming,
                preferredTime: intelligence.profile.preferredContactTime
            };
        }
        
        return urgencyTiming;
    }

    optimizeChannel(action, intelligence) {
        const customerSegment = intelligence.profile.segment || 'small_business';
        const channelEffectiveness = this.channelEffectiveness[customerSegment] || this.channelEffectiveness.small_business;
        
        // Find the most effective channel for this customer segment
        const bestChannel = Object.entries(channelEffectiveness)
            .sort(([,a], [,b]) => b - a)[0][0];
        
        return bestChannel;
    }

    // Fallback methods
    getFallbackRecommendation(customerId, context) {
        return {
            customerId,
            recommendedAction: {
                action: 'general_check_in',
                category: 'engagement',
                priority: 'medium',
                reasoning: 'Standard follow-up recommendation',
                channel: 'email',
                timing: 'within_day',
                confidence: 0.3
            },
            alternativeActions: [],
            confidence: 0.3,
            expectedImpact: 'low',
            reasoning: ['Fallback recommendation due to insufficient data']
        };
    }

    sanitizeIntelligence(intelligence) {
        // Remove sensitive data before returning
        return {
            customerId: intelligence.customerId,
            lifecycle: intelligence.stateAnalysis?.lifecycle,
            health: intelligence.stateAnalysis?.health,
            engagement: intelligence.stateAnalysis?.engagement,
            churnRisk: intelligence.churnRisk?.riskScore,
            sentiment: intelligence.sentiment?.sentiment
        };
    }
}

module.exports = NextBestActionEngine;
