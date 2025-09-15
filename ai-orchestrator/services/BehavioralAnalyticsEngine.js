const AdvancedGeminiAI = require('./AdvancedGeminiAI');

class BehavioralAnalyticsEngine {
    constructor(geminiApiKey) {
        this.geminiAI = new AdvancedGeminiAI(geminiApiKey);
        this.behaviorPatterns = new Map();
        this.customerSegments = new Map();
        this.predictionModels = new Map();
        
        // Behavior scoring weights
        this.behaviorWeights = {
            usage: {
                frequency: 0.25,
                duration: 0.20,
                depth: 0.25,
                consistency: 0.30
            },
            engagement: {
                content_interaction: 0.30,
                feature_adoption: 0.25,
                support_interaction: 0.20,
                community_participation: 0.25
            },
            communication: {
                response_rate: 0.30,
                initiation_rate: 0.25,
                sentiment_trend: 0.25,
                channel_preference: 0.20
            },
            transaction: {
                payment_behavior: 0.35,
                upgrade_history: 0.30,
                usage_vs_plan: 0.35
            }
        };

        // Behavioral indicators for different outcomes
        this.behaviorIndicators = {
            churn_signals: [
                'declining_usage',
                'support_escalations',
                'negative_sentiment_trend',
                'payment_delays',
                'feature_abandonment',
                'reduced_engagement'
            ],
            growth_signals: [
                'increasing_usage',
                'feature_exploration',
                'positive_feedback',
                'referral_activity',
                'upgrade_inquiries',
                'expanded_team_usage'
            ],
            satisfaction_signals: [
                'consistent_usage',
                'positive_interactions',
                'quick_response_times',
                'feature_adoption',
                'low_support_tickets',
                'renewal_early'
            ]
        };

        // Behavioral segments
        this.behaviorSegments = {
            power_user: {
                usage_frequency: 'high',
                feature_adoption: 'high',
                engagement: 'high',
                support_needs: 'low'
            },
            casual_user: {
                usage_frequency: 'medium',
                feature_adoption: 'medium',
                engagement: 'medium',
                support_needs: 'medium'
            },
            struggling_user: {
                usage_frequency: 'low',
                feature_adoption: 'low',
                engagement: 'low',
                support_needs: 'high'
            },
            growing_user: {
                usage_frequency: 'increasing',
                feature_adoption: 'increasing',
                engagement: 'increasing',
                support_needs: 'decreasing'
            },
            at_risk_user: {
                usage_frequency: 'decreasing',
                feature_adoption: 'stagnant',
                engagement: 'decreasing',
                support_needs: 'increasing'
            }
        };
    }

    async analyzeBehavioralPatterns(customerId, behaviorData) {
        try {
            // Extract behavioral features
            const behaviorFeatures = this.extractBehaviorFeatures(behaviorData);
            
            // Analyze usage patterns
            const usageAnalysis = this.analyzeUsagePatterns(behaviorFeatures.usage);
            
            // Analyze engagement patterns
            const engagementAnalysis = this.analyzeEngagementPatterns(behaviorFeatures.engagement);
            
            // Analyze communication patterns
            const communicationAnalysis = this.analyzeCommunicationPatterns(behaviorFeatures.communication);
            
            // Analyze transaction patterns
            const transactionAnalysis = this.analyzeTransactionPatterns(behaviorFeatures.transaction);
            
            // Get AI-powered behavioral insights
            const aiInsights = await this.getAIBehavioralInsights(customerId, behaviorData);
            
            // Identify behavioral segment
            const behaviorSegment = this.identifyBehaviorSegment(behaviorFeatures);
            
            // Predict future behavior
            const behaviorPredictions = await this.predictFutureBehavior(customerId, behaviorFeatures, aiInsights);
            
            // Generate behavioral recommendations
            const recommendations = await this.generateBehavioralRecommendations(customerId, behaviorFeatures, aiInsights);
            
            return {
                customerId,
                behaviorFeatures,
                analysis: {
                    usage: usageAnalysis,
                    engagement: engagementAnalysis,
                    communication: communicationAnalysis,
                    transaction: transactionAnalysis
                },
                behaviorSegment,
                aiInsights,
                predictions: behaviorPredictions,
                recommendations,
                riskFactors: this.identifyBehavioralRisks(behaviorFeatures),
                opportunities: this.identifyBehavioralOpportunities(behaviorFeatures),
                trends: this.analyzeBehavioralTrends(behaviorFeatures),
                anomalies: this.detectBehavioralAnomalies(behaviorFeatures)
            };
        } catch (error) {
            console.error('Error analyzing behavioral patterns:', error);
            return this.getFallbackBehaviorAnalysis(customerId);
        }
    }

    extractBehaviorFeatures(behaviorData) {
        return {
            usage: {
                frequency: this.calculateUsageFrequency(behaviorData.sessions || []),
                duration: this.calculateAverageSessionDuration(behaviorData.sessions || []),
                depth: this.calculateUsageDepth(behaviorData.features || {}),
                consistency: this.calculateUsageConsistency(behaviorData.sessions || []),
                peakTimes: this.identifyPeakUsageTimes(behaviorData.sessions || []),
                featureUsage: this.analyzeFeatureUsage(behaviorData.features || {})
            },
            engagement: {
                contentInteraction: this.analyzeContentInteraction(behaviorData.content || []),
                featureAdoption: this.analyzeFeatureAdoption(behaviorData.features || {}),
                supportInteraction: this.analyzeSupportInteraction(behaviorData.support || []),
                communityParticipation: this.analyzeCommunityParticipation(behaviorData.community || []),
                feedbackProvision: this.analyzeFeedbackProvision(behaviorData.feedback || [])
            },
            communication: {
                responseRate: this.calculateResponseRate(behaviorData.communications || []),
                initiationRate: this.calculateInitiationRate(behaviorData.communications || []),
                sentimentTrend: this.analyzeSentimentTrend(behaviorData.communications || []),
                channelPreference: this.analyzeChannelPreference(behaviorData.communications || []),
                communicationFrequency: this.calculateCommunicationFrequency(behaviorData.communications || [])
            },
            transaction: {
                paymentBehavior: this.analyzePaymentBehavior(behaviorData.billing || []),
                upgradeHistory: this.analyzeUpgradeHistory(behaviorData.subscriptions || []),
                usageVsPlan: this.analyzeUsageVsPlan(behaviorData.usage || {}, behaviorData.plan || {}),
                spendingPattern: this.analyzeSpendingPattern(behaviorData.billing || [])
            }
        };
    }

    analyzeUsagePatterns(usageData) {
        const patterns = {
            trend: this.calculateUsageTrend(usageData),
            seasonality: this.detectSeasonality(usageData),
            consistency: usageData.consistency,
            intensity: this.calculateUsageIntensity(usageData),
            efficiency: this.calculateUsageEfficiency(usageData)
        };

        // Classify usage pattern
        patterns.classification = this.classifyUsagePattern(patterns);
        
        // Identify usage anomalies
        patterns.anomalies = this.identifyUsageAnomalies(usageData);
        
        // Calculate usage health score
        patterns.healthScore = this.calculateUsageHealthScore(patterns);

        return patterns;
    }

    analyzeEngagementPatterns(engagementData) {
        const patterns = {
            overallLevel: this.calculateOverallEngagement(engagementData),
            contentEngagement: engagementData.contentInteraction,
            featureEngagement: engagementData.featureAdoption,
            supportEngagement: engagementData.supportInteraction,
            communityEngagement: engagementData.communityParticipation,
            feedbackEngagement: engagementData.feedbackProvision
        };

        // Calculate engagement trajectory
        patterns.trajectory = this.calculateEngagementTrajectory(patterns);
        
        // Identify engagement drivers
        patterns.drivers = this.identifyEngagementDrivers(patterns);
        
        // Calculate engagement quality
        patterns.quality = this.calculateEngagementQuality(patterns);

        return patterns;
    }

    analyzeCommunicationPatterns(communicationData) {
        const patterns = {
            responsiveness: communicationData.responseRate,
            proactivity: communicationData.initiationRate,
            sentimentEvolution: communicationData.sentimentTrend,
            channelBehavior: communicationData.channelPreference,
            frequency: communicationData.communicationFrequency
        };

        // Analyze communication effectiveness
        patterns.effectiveness = this.calculateCommunicationEffectiveness(patterns);
        
        // Identify communication preferences
        patterns.preferences = this.identifyCommunicationPreferences(patterns);
        
        // Calculate communication health
        patterns.health = this.calculateCommunicationHealth(patterns);

        return patterns;
    }

    analyzeTransactionPatterns(transactionData) {
        const patterns = {
            paymentReliability: transactionData.paymentBehavior,
            growthBehavior: transactionData.upgradeHistory,
            valueAlignment: transactionData.usageVsPlan,
            spendingTrend: transactionData.spendingPattern
        };

        // Calculate transaction health
        patterns.health = this.calculateTransactionHealth(patterns);
        
        // Identify revenue opportunities
        patterns.revenueOpportunities = this.identifyRevenueOpportunities(patterns);
        
        // Assess payment risk
        patterns.paymentRisk = this.assessPaymentRisk(patterns);

        return patterns;
    }

    async getAIBehavioralInsights(customerId, behaviorData) {
        const prompt = `Analyze customer behavioral patterns for deep insights:

CUSTOMER ID: ${customerId}

USAGE BEHAVIOR:
- Session frequency: ${behaviorData.sessions?.length || 0} sessions
- Average duration: ${this.calculateAverageSessionDuration(behaviorData.sessions || [])} minutes
- Feature usage: ${Object.keys(behaviorData.features || {}).length} features used
- Peak usage times: ${this.identifyPeakUsageTimes(behaviorData.sessions || []).join(', ')}

ENGAGEMENT BEHAVIOR:
- Content interactions: ${behaviorData.content?.length || 0}
- Support tickets: ${behaviorData.support?.length || 0}
- Community participation: ${behaviorData.community?.length || 0}
- Feedback provided: ${behaviorData.feedback?.length || 0}

COMMUNICATION BEHAVIOR:
- Total communications: ${behaviorData.communications?.length || 0}
- Response rate: ${this.calculateResponseRate(behaviorData.communications || [])}%
- Preferred channels: ${this.analyzeChannelPreference(behaviorData.communications || []).join(', ')}

TRANSACTION BEHAVIOR:
- Payment history: ${behaviorData.billing?.length || 0} transactions
- Subscription changes: ${behaviorData.subscriptions?.length || 0}
- Current plan utilization: ${this.analyzeUsageVsPlan(behaviorData.usage || {}, behaviorData.plan || {})}%

Provide comprehensive behavioral analysis:

Return JSON:
{
  "behaviorProfile": "detailed_profile_description",
  "personalityTraits": ["trait1", "trait2"],
  "motivationFactors": ["factor1", "factor2"],
  "painPoints": ["pain1", "pain2"],
  "satisfactionDrivers": ["driver1", "driver2"],
  "behaviorTrends": {
    "usage": "increasing|stable|decreasing",
    "engagement": "improving|stable|declining",
    "satisfaction": "growing|stable|declining"
  },
  "riskIndicators": ["risk1", "risk2"],
  "growthIndicators": ["growth1", "growth2"],
  "predictedActions": ["action1", "action2"],
  "interventionOpportunities": ["opportunity1", "opportunity2"],
  "behaviorScore": 0,
  "confidence": 0.0,
  "keyInsights": ["insight1", "insight2"],
  "recommendedApproach": "approach_strategy"
}`;

        try {
            const result = await this.geminiAI.model.generateContent(prompt);
            const response = result.response.text();
            
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
        } catch (error) {
            console.error('Error getting AI behavioral insights:', error);
        }

        return this.getFallbackAIInsights();
    }

    identifyBehaviorSegment(behaviorFeatures) {
        const scores = {};
        
        // Score against each behavioral segment
        Object.entries(this.behaviorSegments).forEach(([segment, criteria]) => {
            scores[segment] = this.calculateSegmentMatch(behaviorFeatures, criteria);
        });
        
        // Find best matching segment
        const bestMatch = Object.entries(scores)
            .sort(([,a], [,b]) => b - a)[0];
        
        return {
            primary: bestMatch[0],
            confidence: bestMatch[1],
            allScores: scores,
            characteristics: this.behaviorSegments[bestMatch[0]]
        };
    }

    async predictFutureBehavior(customerId, behaviorFeatures, aiInsights) {
        const predictions = {
            usage: this.predictUsageBehavior(behaviorFeatures.usage),
            engagement: this.predictEngagementBehavior(behaviorFeatures.engagement),
            satisfaction: this.predictSatisfactionBehavior(behaviorFeatures),
            churnRisk: this.predictChurnRiskFromBehavior(behaviorFeatures),
            growthPotential: this.predictGrowthPotential(behaviorFeatures),
            nextActions: aiInsights.predictedActions || []
        };

        // Calculate prediction confidence
        predictions.confidence = this.calculatePredictionConfidence(behaviorFeatures, aiInsights);
        
        // Generate timeline predictions
        predictions.timeline = {
            shortTerm: this.generateShortTermPredictions(behaviorFeatures),
            mediumTerm: this.generateMediumTermPredictions(behaviorFeatures),
            longTerm: this.generateLongTermPredictions(behaviorFeatures)
        };

        return predictions;
    }

    async generateBehavioralRecommendations(customerId, behaviorFeatures, aiInsights) {
        const recommendations = {
            immediate: [],
            shortTerm: [],
            longTerm: []
        };

        // Generate usage optimization recommendations
        const usageRecommendations = this.generateUsageRecommendations(behaviorFeatures.usage);
        recommendations.immediate.push(...usageRecommendations.immediate);
        recommendations.shortTerm.push(...usageRecommendations.shortTerm);

        // Generate engagement improvement recommendations
        const engagementRecommendations = this.generateEngagementRecommendations(behaviorFeatures.engagement);
        recommendations.immediate.push(...engagementRecommendations.immediate);
        recommendations.shortTerm.push(...engagementRecommendations.shortTerm);

        // Generate communication optimization recommendations
        const communicationRecommendations = this.generateCommunicationRecommendations(behaviorFeatures.communication);
        recommendations.immediate.push(...communicationRecommendations.immediate);

        // Add AI-powered recommendations
        if (aiInsights.interventionOpportunities) {
            recommendations.immediate.push(...aiInsights.interventionOpportunities.slice(0, 2));
            recommendations.shortTerm.push(...aiInsights.interventionOpportunities.slice(2));
        }

        return recommendations;
    }

    // Utility calculation methods
    calculateUsageFrequency(sessions) {
        if (!sessions || sessions.length === 0) return 0;
        
        const now = new Date();
        const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        
        const recentSessions = sessions.filter(session => 
            new Date(session.timestamp) >= thirtyDaysAgo
        );
        
        return recentSessions.length / 30; // Sessions per day
    }

    calculateAverageSessionDuration(sessions) {
        if (!sessions || sessions.length === 0) return 0;
        
        const totalDuration = sessions.reduce((sum, session) => 
            sum + (session.duration || 0), 0
        );
        
        return totalDuration / sessions.length;
    }

    calculateUsageDepth(features) {
        if (!features || Object.keys(features).length === 0) return 0;
        
        const totalFeatures = Object.keys(features).length;
        const usedFeatures = Object.values(features).filter(usage => usage > 0).length;
        
        return usedFeatures / Math.max(1, totalFeatures);
    }

    calculateUsageConsistency(sessions) {
        if (!sessions || sessions.length < 7) return 0.5;
        
        // Calculate daily usage for the last 30 days
        const dailyUsage = this.calculateDailyUsage(sessions);
        const mean = dailyUsage.reduce((a, b) => a + b, 0) / dailyUsage.length;
        
        if (mean === 0) return 0;
        
        const variance = dailyUsage.reduce((sum, usage) => 
            sum + Math.pow(usage - mean, 2), 0
        ) / dailyUsage.length;
        
        const coefficient = Math.sqrt(variance) / mean;
        return Math.max(0, 1 - coefficient); // Lower coefficient = higher consistency
    }

    calculateDailyUsage(sessions) {
        const dailyUsage = new Array(30).fill(0);
        const now = new Date();
        
        sessions.forEach(session => {
            const sessionDate = new Date(session.timestamp);
            const daysAgo = Math.floor((now - sessionDate) / (24 * 60 * 60 * 1000));
            
            if (daysAgo >= 0 && daysAgo < 30) {
                dailyUsage[29 - daysAgo] += session.duration || 1;
            }
        });
        
        return dailyUsage;
    }

    identifyPeakUsageTimes(sessions) {
        if (!sessions || sessions.length === 0) return [];
        
        const hourCounts = new Array(24).fill(0);
        
        sessions.forEach(session => {
            const hour = new Date(session.timestamp).getHours();
            hourCounts[hour]++;
        });
        
        const maxCount = Math.max(...hourCounts);
        const peakHours = [];
        
        hourCounts.forEach((count, hour) => {
            if (count >= maxCount * 0.8) { // Within 80% of peak
                peakHours.push(`${hour}:00`);
            }
        });
        
        return peakHours;
    }

    calculateResponseRate(communications) {
        if (!communications || communications.length === 0) return 0;
        
        const inboundMessages = communications.filter(comm => comm.direction === 'inbound');
        const respondedMessages = communications.filter(comm => 
            comm.direction === 'outbound' && comm.isResponse
        );
        
        return inboundMessages.length > 0 ? 
            (respondedMessages.length / inboundMessages.length) * 100 : 0;
    }

    // Fallback methods
    getFallbackBehaviorAnalysis(customerId) {
        return {
            customerId,
            behaviorFeatures: {},
            analysis: {
                usage: { healthScore: 0.5, classification: 'unknown' },
                engagement: { overallLevel: 0.5, quality: 0.5 },
                communication: { health: 0.5, effectiveness: 0.5 },
                transaction: { health: 0.5, paymentRisk: 0.3 }
            },
            behaviorSegment: { primary: 'casual_user', confidence: 0.3 },
            predictions: { confidence: 0.3 },
            recommendations: { immediate: [], shortTerm: [], longTerm: [] },
            riskFactors: ['insufficient_data'],
            opportunities: []
        };
    }

    getFallbackAIInsights() {
        return {
            behaviorProfile: 'Insufficient data for detailed analysis',
            personalityTraits: [],
            motivationFactors: [],
            painPoints: ['data_insufficient'],
            satisfactionDrivers: [],
            behaviorTrends: {
                usage: 'stable',
                engagement: 'stable',
                satisfaction: 'stable'
            },
            riskIndicators: [],
            growthIndicators: [],
            predictedActions: [],
            interventionOpportunities: [],
            behaviorScore: 50,
            confidence: 0.3,
            keyInsights: ['More data needed for accurate analysis'],
            recommendedApproach: 'data_collection'
        };
    }
}

module.exports = BehavioralAnalyticsEngine;
