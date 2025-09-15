const { EventEmitter } = require('events');
const { AdvancedGeminiAI } = require('./AdvancedGeminiAI');

class PredictiveIntentEngine extends EventEmitter {
    constructor() {
        super();
        this.geminiAI = new AdvancedGeminiAI();
        this.behaviorPatterns = new Map();
        this.intentPredictions = new Map();
        this.customerProfiles = new Map();
        this.sessionTracking = new Map();
        this.predictiveModels = {
            intentClassification: null,
            behaviorAnalysis: null,
            churnPrediction: null,
            satisfactionPredictor: null
        };
        this.initializePredictiveModels();
    }

    async initializePredictiveModels() {
        try {
            // Initialize ML models for different prediction types
            this.predictiveModels = {
                intentClassification: {
                    model: 'gemini-pro',
                    confidence_threshold: 0.85,
                    categories: [
                        'billing_inquiry', 'technical_support', 'product_question',
                        'cancellation_intent', 'upgrade_interest', 'complaint',
                        'feature_request', 'integration_help', 'training_need'
                    ]
                },
                behaviorAnalysis: {
                    patterns: [
                        'frequent_visitor', 'price_sensitive', 'feature_explorer',
                        'support_dependent', 'self_service_preferred', 'urgent_responder'
                    ],
                    signals: [
                        'page_views', 'time_spent', 'feature_usage', 'support_history',
                        'response_time_preference', 'channel_preference'
                    ]
                },
                churnPrediction: {
                    risk_factors: [
                        'decreased_usage', 'support_ticket_frequency', 'billing_issues',
                        'feature_complaints', 'competitor_mentions', 'contract_expiry'
                    ],
                    risk_levels: ['low', 'medium', 'high', 'critical']
                },
                satisfactionPredictor: {
                    indicators: [
                        'response_time', 'resolution_quality', 'agent_rating',
                        'follow_up_needed', 'escalation_history', 'sentiment_trend'
                    ]
                }
            };

            console.log('✅ Predictive Intent Engine models initialized');
        } catch (error) {
            console.error('❌ Error initializing predictive models:', error);
        }
    }

    async analyzeCustomerBehavior(customerId, sessionData, historicalData = {}) {
        try {
            const behaviorProfile = {
                customerId,
                timestamp: new Date().toISOString(),
                session: sessionData,
                historical: historicalData,
                patterns: {},
                predictions: {},
                confidence: 0
            };

            // Analyze current session behavior
            const sessionAnalysis = await this.analyzeSessionBehavior(sessionData);
            
            // Analyze historical patterns
            const historicalAnalysis = await this.analyzeHistoricalPatterns(customerId, historicalData);
            
            // Generate behavior predictions
            const predictions = await this.generateBehaviorPredictions(sessionAnalysis, historicalAnalysis);

            behaviorProfile.patterns = sessionAnalysis;
            behaviorProfile.predictions = predictions;
            behaviorProfile.confidence = this.calculateConfidenceScore(sessionAnalysis, historicalAnalysis);

            // Store behavior profile
            this.customerProfiles.set(customerId, behaviorProfile);

            // Emit behavior analysis event
            this.emit('behavior_analyzed', {
                customerId,
                profile: behaviorProfile,
                recommendations: await this.generateRecommendations(behaviorProfile)
            });

            return behaviorProfile;

        } catch (error) {
            console.error('Error analyzing customer behavior:', error);
            return null;
        }
    }

    async analyzeSessionBehavior(sessionData) {
        const {
            pageViews = [],
            timeSpent = 0,
            clickPatterns = [],
            searchQueries = [],
            featureInteractions = [],
            deviceInfo = {},
            referralSource = ''
        } = sessionData;

        const analysis = {
            engagement_level: this.calculateEngagementLevel(timeSpent, pageViews.length),
            intent_signals: [],
            behavior_type: '',
            urgency_indicators: [],
            preferences: {}
        };

        // Analyze page view patterns
        if (pageViews.length > 0) {
            const pricingPageViews = pageViews.filter(p => p.includes('pricing')).length;
            const supportPageViews = pageViews.filter(p => p.includes('support')).length;
            const featurePageViews = pageViews.filter(p => p.includes('features')).length;

            if (pricingPageViews > 2) {
                analysis.intent_signals.push('pricing_interest');
            }
            if (supportPageViews > 1) {
                analysis.intent_signals.push('support_need');
            }
            if (featurePageViews > 3) {
                analysis.intent_signals.push('feature_exploration');
            }
        }

        // Analyze search queries for intent
        for (const query of searchQueries) {
            const intentAnalysis = await this.analyzeSearchIntent(query);
            if (intentAnalysis.confidence > 0.7) {
                analysis.intent_signals.push(intentAnalysis.intent);
            }
        }

        // Determine behavior type
        analysis.behavior_type = this.classifyBehaviorType(analysis);

        // Detect urgency indicators
        analysis.urgency_indicators = this.detectUrgencyIndicators(sessionData);

        return analysis;
    }

    async analyzeHistoricalPatterns(customerId, historicalData) {
        const {
            pastTickets = [],
            purchaseHistory = [],
            usageMetrics = {},
            communicationHistory = [],
            satisfactionScores = []
        } = historicalData;

        const patterns = {
            support_frequency: this.calculateSupportFrequency(pastTickets),
            preferred_channels: this.analyzeChannelPreferences(communicationHistory),
            issue_categories: this.categorizeHistoricalIssues(pastTickets),
            satisfaction_trend: this.analyzeSatisfactionTrend(satisfactionScores),
            usage_patterns: this.analyzeUsagePatterns(usageMetrics),
            churn_risk: await this.calculateChurnRisk(customerId, historicalData)
        };

        return patterns;
    }

    async generateBehaviorPredictions(sessionAnalysis, historicalAnalysis) {
        const predictions = {
            likely_intent: null,
            next_action_probability: {},
            support_need_likelihood: 0,
            satisfaction_prediction: 0,
            churn_risk_score: 0,
            recommended_approach: ''
        };

        // Predict likely intent using AI
        const intentPrediction = await this.predictCustomerIntent(sessionAnalysis, historicalAnalysis);
        predictions.likely_intent = intentPrediction;

        // Calculate next action probabilities
        predictions.next_action_probability = {
            contact_support: this.calculateContactSupportProbability(sessionAnalysis, historicalAnalysis),
            make_purchase: this.calculatePurchaseProbability(sessionAnalysis, historicalAnalysis),
            cancel_service: this.calculateCancellationProbability(sessionAnalysis, historicalAnalysis),
            upgrade_plan: this.calculateUpgradeProbability(sessionAnalysis, historicalAnalysis)
        };

        // Predict support need likelihood
        predictions.support_need_likelihood = this.calculateSupportNeedLikelihood(sessionAnalysis);

        // Predict satisfaction
        predictions.satisfaction_prediction = this.predictSatisfaction(historicalAnalysis);

        // Calculate churn risk
        predictions.churn_risk_score = historicalAnalysis.churn_risk || 0;

        // Recommend approach
        predictions.recommended_approach = this.recommendApproach(predictions);

        return predictions;
    }

    async predictCustomerIntent(sessionAnalysis, historicalAnalysis) {
        try {
            const prompt = `
            Analyze customer behavior and predict their primary intent:
            
            Session Analysis: ${JSON.stringify(sessionAnalysis)}
            Historical Patterns: ${JSON.stringify(historicalAnalysis)}
            
            Based on this data, predict the customer's most likely intent from these categories:
            - billing_inquiry
            - technical_support
            - product_question
            - cancellation_intent
            - upgrade_interest
            - complaint
            - feature_request
            - integration_help
            - training_need
            
            Return JSON with: {"intent": "category", "confidence": 0.0-1.0, "reasoning": "explanation"}
            `;

            const response = await this.geminiAI.generateResponse(prompt, {
                temperature: 0.3,
                maxTokens: 200
            });

            return JSON.parse(response);

        } catch (error) {
            console.error('Error predicting customer intent:', error);
            return { intent: 'unknown', confidence: 0, reasoning: 'Analysis failed' };
        }
    }

    async analyzeSearchIntent(query) {
        try {
            const prompt = `
            Analyze this search query and determine the customer's intent: "${query}"
            
            Classify the intent and provide confidence score:
            Return JSON: {"intent": "category", "confidence": 0.0-1.0}
            `;

            const response = await this.geminiAI.generateResponse(prompt, {
                temperature: 0.2,
                maxTokens: 100
            });

            return JSON.parse(response);

        } catch (error) {
            return { intent: 'unknown', confidence: 0 };
        }
    }

    calculateEngagementLevel(timeSpent, pageViews) {
        const timeScore = Math.min(timeSpent / 300, 1); // Normalize to 5 minutes
        const pageScore = Math.min(pageViews / 10, 1); // Normalize to 10 pages
        return (timeScore + pageScore) / 2;
    }

    classifyBehaviorType(analysis) {
        const { engagement_level, intent_signals } = analysis;

        if (engagement_level > 0.8 && intent_signals.includes('feature_exploration')) {
            return 'feature_explorer';
        } else if (intent_signals.includes('pricing_interest')) {
            return 'price_sensitive';
        } else if (intent_signals.includes('support_need')) {
            return 'support_dependent';
        } else if (engagement_level > 0.6) {
            return 'engaged_user';
        } else {
            return 'casual_visitor';
        }
    }

    detectUrgencyIndicators(sessionData) {
        const indicators = [];
        const { searchQueries = [], clickPatterns = [] } = sessionData;

        // Check for urgent keywords
        const urgentKeywords = ['urgent', 'emergency', 'broken', 'not working', 'help', 'asap'];
        for (const query of searchQueries) {
            if (urgentKeywords.some(keyword => query.toLowerCase().includes(keyword))) {
                indicators.push('urgent_language');
                break;
            }
        }

        // Check for rapid clicking patterns
        if (clickPatterns.length > 20) {
            indicators.push('rapid_clicking');
        }

        return indicators;
    }

    calculateSupportFrequency(pastTickets) {
        if (!pastTickets.length) return 'none';
        
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const recentTickets = pastTickets.filter(ticket => 
            new Date(ticket.created_at) > thirtyDaysAgo
        );

        if (recentTickets.length > 5) return 'high';
        if (recentTickets.length > 2) return 'medium';
        if (recentTickets.length > 0) return 'low';
        return 'none';
    }

    analyzeChannelPreferences(communicationHistory) {
        const channelCounts = {};
        
        for (const comm of communicationHistory) {
            channelCounts[comm.channel] = (channelCounts[comm.channel] || 0) + 1;
        }

        const sortedChannels = Object.entries(channelCounts)
            .sort(([,a], [,b]) => b - a)
            .map(([channel]) => channel);

        return {
            primary: sortedChannels[0] || 'email',
            secondary: sortedChannels[1] || 'chat',
            distribution: channelCounts
        };
    }

    categorizeHistoricalIssues(pastTickets) {
        const categories = {};
        
        for (const ticket of pastTickets) {
            const category = ticket.category || 'general';
            categories[category] = (categories[category] || 0) + 1;
        }

        return categories;
    }

    analyzeSatisfactionTrend(satisfactionScores) {
        if (!satisfactionScores.length) return { trend: 'unknown', average: 0 };

        const average = satisfactionScores.reduce((sum, score) => sum + score.rating, 0) / satisfactionScores.length;
        
        // Calculate trend (last 3 vs previous 3)
        const recent = satisfactionScores.slice(-3);
        const previous = satisfactionScores.slice(-6, -3);
        
        if (recent.length && previous.length) {
            const recentAvg = recent.reduce((sum, s) => sum + s.rating, 0) / recent.length;
            const previousAvg = previous.reduce((sum, s) => sum + s.rating, 0) / previous.length;
            
            const trend = recentAvg > previousAvg ? 'improving' : 
                         recentAvg < previousAvg ? 'declining' : 'stable';
            
            return { trend, average, recent: recentAvg, previous: previousAvg };
        }

        return { trend: 'stable', average };
    }

    analyzeUsagePatterns(usageMetrics) {
        const {
            daily_active_days = 0,
            features_used = [],
            session_duration_avg = 0,
            last_login = null
        } = usageMetrics;

        return {
            activity_level: daily_active_days > 20 ? 'high' : daily_active_days > 10 ? 'medium' : 'low',
            feature_adoption: features_used.length,
            engagement_quality: session_duration_avg > 600 ? 'high' : session_duration_avg > 300 ? 'medium' : 'low',
            recency: last_login ? this.calculateRecency(last_login) : 'unknown'
        };
    }

    async calculateChurnRisk(customerId, historicalData) {
        const riskFactors = {
            decreased_usage: 0,
            support_frequency: 0,
            satisfaction_decline: 0,
            billing_issues: 0,
            feature_complaints: 0
        };

        // Analyze usage decline
        const { usageMetrics = {} } = historicalData;
        if (usageMetrics.daily_active_days < 5) {
            riskFactors.decreased_usage = 0.3;
        }

        // Analyze support frequency
        const supportFreq = this.calculateSupportFrequency(historicalData.pastTickets || []);
        if (supportFreq === 'high') {
            riskFactors.support_frequency = 0.2;
        }

        // Analyze satisfaction trend
        const satisfactionTrend = this.analyzeSatisfactionTrend(historicalData.satisfactionScores || []);
        if (satisfactionTrend.trend === 'declining') {
            riskFactors.satisfaction_decline = 0.25;
        }

        // Calculate total risk score
        const totalRisk = Object.values(riskFactors).reduce((sum, risk) => sum + risk, 0);
        
        return Math.min(totalRisk, 1.0);
    }

    calculateContactSupportProbability(sessionAnalysis, historicalAnalysis) {
        let probability = 0;

        // Session indicators
        if (sessionAnalysis.intent_signals.includes('support_need')) probability += 0.4;
        if (sessionAnalysis.urgency_indicators.length > 0) probability += 0.3;
        if (sessionAnalysis.behavior_type === 'support_dependent') probability += 0.2;

        // Historical indicators
        if (historicalAnalysis.support_frequency === 'high') probability += 0.1;

        return Math.min(probability, 1.0);
    }

    calculatePurchaseProbability(sessionAnalysis, historicalAnalysis) {
        let probability = 0;

        if (sessionAnalysis.intent_signals.includes('pricing_interest')) probability += 0.3;
        if (sessionAnalysis.intent_signals.includes('feature_exploration')) probability += 0.2;
        if (sessionAnalysis.engagement_level > 0.7) probability += 0.2;

        return Math.min(probability, 1.0);
    }

    calculateCancellationProbability(sessionAnalysis, historicalAnalysis) {
        let probability = historicalAnalysis.churn_risk || 0;

        if (sessionAnalysis.intent_signals.includes('cancellation_intent')) probability += 0.5;
        if (historicalAnalysis.satisfaction_trend?.trend === 'declining') probability += 0.2;

        return Math.min(probability, 1.0);
    }

    calculateUpgradeProbability(sessionAnalysis, historicalAnalysis) {
        let probability = 0;

        if (sessionAnalysis.intent_signals.includes('upgrade_interest')) probability += 0.4;
        if (sessionAnalysis.intent_signals.includes('feature_exploration')) probability += 0.2;
        if (historicalAnalysis.usage_patterns?.activity_level === 'high') probability += 0.2;

        return Math.min(probability, 1.0);
    }

    calculateSupportNeedLikelihood(sessionAnalysis) {
        let likelihood = 0;

        if (sessionAnalysis.intent_signals.includes('support_need')) likelihood += 0.5;
        if (sessionAnalysis.urgency_indicators.length > 0) likelihood += 0.3;
        if (sessionAnalysis.behavior_type === 'support_dependent') likelihood += 0.2;

        return Math.min(likelihood, 1.0);
    }

    predictSatisfaction(historicalAnalysis) {
        const { satisfaction_trend } = historicalAnalysis;
        
        if (!satisfaction_trend) return 0.5;

        let prediction = satisfaction_trend.average / 5; // Normalize to 0-1

        // Adjust based on trend
        if (satisfaction_trend.trend === 'improving') prediction += 0.1;
        if (satisfaction_trend.trend === 'declining') prediction -= 0.1;

        return Math.max(0, Math.min(1, prediction));
    }

    recommendApproach(predictions) {
        const { likely_intent, next_action_probability, support_need_likelihood } = predictions;

        if (support_need_likelihood > 0.7) {
            return 'proactive_support_outreach';
        }

        if (next_action_probability.cancel_service > 0.6) {
            return 'retention_intervention';
        }

        if (next_action_probability.make_purchase > 0.5) {
            return 'sales_assistance';
        }

        if (likely_intent?.intent === 'technical_support') {
            return 'technical_support_ready';
        }

        return 'standard_monitoring';
    }

    calculateConfidenceScore(sessionAnalysis, historicalAnalysis) {
        let confidence = 0.5; // Base confidence

        // Increase confidence based on data quality
        if (sessionAnalysis.intent_signals.length > 0) confidence += 0.1;
        if (sessionAnalysis.engagement_level > 0.5) confidence += 0.1;
        if (historicalAnalysis.support_frequency !== 'none') confidence += 0.1;
        if (historicalAnalysis.satisfaction_trend?.trend !== 'unknown') confidence += 0.1;

        return Math.min(confidence, 1.0);
    }

    calculateRecency(lastLogin) {
        const daysSince = (Date.now() - new Date(lastLogin)) / (1000 * 60 * 60 * 24);
        
        if (daysSince < 1) return 'today';
        if (daysSince < 7) return 'this_week';
        if (daysSince < 30) return 'this_month';
        return 'older';
    }

    async generateRecommendations(behaviorProfile) {
        const { predictions, patterns } = behaviorProfile;
        const recommendations = [];

        // Proactive support recommendations
        if (predictions.support_need_likelihood > 0.6) {
            recommendations.push({
                type: 'proactive_support',
                priority: 'high',
                action: 'Initiate proactive support chat',
                message: 'We noticed you might need assistance. How can we help?'
            });
        }

        // Retention recommendations
        if (predictions.churn_risk_score > 0.7) {
            recommendations.push({
                type: 'retention',
                priority: 'critical',
                action: 'Immediate retention intervention',
                message: 'Schedule call with customer success manager'
            });
        }

        // Upsell recommendations
        if (predictions.next_action_probability.upgrade_plan > 0.5) {
            recommendations.push({
                type: 'upsell',
                priority: 'medium',
                action: 'Present upgrade options',
                message: 'Show relevant premium features'
            });
        }

        return recommendations;
    }

    // Public API methods
    async trackCustomerSession(customerId, sessionData) {
        this.sessionTracking.set(customerId, {
            ...sessionData,
            startTime: Date.now(),
            lastActivity: Date.now()
        });

        return this.analyzeCustomerBehavior(customerId, sessionData);
    }

    async getPredictiveInsights(customerId) {
        return this.customerProfiles.get(customerId) || null;
    }

    async updateBehaviorPattern(customerId, newData) {
        const existing = this.customerProfiles.get(customerId);
        if (existing) {
            const updated = await this.analyzeCustomerBehavior(customerId, newData, existing.historical);
            return updated;
        }
        return null;
    }
}

module.exports = { PredictiveIntentEngine };
