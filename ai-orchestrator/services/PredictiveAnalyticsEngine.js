const AdvancedGeminiAI = require('./AdvancedGeminiAI');

class PredictiveAnalyticsEngine {
    constructor(geminiApiKey) {
        this.geminiAI = new AdvancedGeminiAI(geminiApiKey);
        this.predictionModels = new Map();
        this.analyticsCache = new Map();
        this.modelAccuracy = new Map();
        this.featureImportance = {
            clv: {
                monthlySpend: 0.30,
                usageConsistency: 0.25,
                productAdoption: 0.20,
                supportInteractions: 0.15,
                satisfactionScore: 0.10
            },
            leadScoring: {
                demographicFit: 0.25,
                behavioralSignals: 0.30,
                engagementLevel: 0.20,
                companyProfile: 0.15,
                timingIndicators: 0.10
            },
            nextBestAction: {
                customerStage: 0.25,
                recentBehavior: 0.30,
                preferredChannels: 0.20,
                businessGoals: 0.15,
                seasonalFactors: 0.10
            }
        };
    }

    async predictCustomerLifetimeValue(customerId, customerData) {
        try {
            // Extract CLV features
            const clvFeatures = this.extractCLVFeatures(customerData);
            
            // Calculate base CLV using traditional methods
            const baseCLV = this.calculateBaseCLV(clvFeatures);
            
            // Enhance with Gemini AI predictions
            const aiPrediction = await this.geminiAI.predictCustomerLifetimeValue(customerId, customerData);
            
            // Combine predictions with confidence weighting
            const finalCLV = this.combineCLVPredictions(baseCLV, aiPrediction);
            
            // Generate growth recommendations
            const growthStrategy = await this.generateGrowthStrategy(customerId, finalCLV, customerData);
            
            return {
                customerId,
                predictions: {
                    clv12Month: finalCLV.clv12Month,
                    clv24Month: finalCLV.clv24Month,
                    clv36Month: finalCLV.clv36Month,
                    lifetimeValue: finalCLV.lifetimeValue
                },
                confidence: finalCLV.confidence,
                growthPotential: aiPrediction.growthPotential,
                keyDrivers: aiPrediction.keyDrivers,
                riskFactors: aiPrediction.riskFactors,
                growthStrategy,
                segmentation: this.segmentCustomer(finalCLV),
                benchmarking: this.benchmarkAgainstPeers(finalCLV, customerData),
                recommendations: aiPrediction.recommendations
            };
        } catch (error) {
            console.error('Error predicting CLV:', error);
            return this.getFallbackCLVPrediction(customerId, customerData);
        }
    }

    async scoreLeadIntelligently(leadId, leadData) {
        try {
            // Extract lead scoring features
            const leadFeatures = this.extractLeadFeatures(leadData);
            
            // Calculate base score using weighted features
            const baseScore = this.calculateBaseLeadScore(leadFeatures);
            
            // Enhance with AI analysis
            const aiAnalysis = await this.analyzeLeadWithAI(leadId, leadData);
            
            // Combine scores
            const finalScore = this.combineLeadScores(baseScore, aiAnalysis.score);
            
            // Generate lead nurturing strategy
            const nurturingStrategy = await this.generateNurturingStrategy(leadId, finalScore, leadData);
            
            return {
                leadId,
                score: finalScore,
                grade: this.getLeadGrade(finalScore),
                confidence: aiAnalysis.confidence,
                readinessToClose: aiAnalysis.readinessToClose,
                timeToConversion: aiAnalysis.timeToConversion,
                conversionProbability: aiAnalysis.conversionProbability,
                keyFactors: leadFeatures.topFactors,
                aiInsights: aiAnalysis.insights,
                nurturingStrategy,
                competitiveThreats: aiAnalysis.competitiveThreats,
                urgencyIndicators: aiAnalysis.urgencyIndicators,
                recommendedActions: nurturingStrategy.actions
            };
        } catch (error) {
            console.error('Error scoring lead:', error);
            return this.getFallbackLeadScore(leadId, leadData);
        }
    }

    async recommendNextBestAction(customerId, context) {
        try {
            // Analyze current customer state
            const customerState = await this.analyzeCustomerState(customerId, context);
            
            // Generate action recommendations using AI
            const aiRecommendation = await this.geminiAI.generateNextBestAction(customerId, context.customerProfile, context);
            
            // Calculate action impact predictions
            const impactPredictions = await this.predictActionImpacts(customerId, aiRecommendation, context);
            
            // Optimize timing and personalization
            const optimizedAction = await this.optimizeActionExecution(aiRecommendation, impactPredictions, context);
            
            return {
                customerId,
                recommendedAction: optimizedAction,
                alternativeActions: aiRecommendation.alternativeActions,
                impactPredictions,
                confidence: aiRecommendation.confidence || 0.8,
                reasoning: aiRecommendation.reasoning,
                executionPlan: {
                    timeline: optimizedAction.timing,
                    channel: optimizedAction.channel,
                    personalization: optimizedAction.personalization,
                    followUpSequence: this.generateFollowUpSequence(optimizedAction)
                },
                successMetrics: aiRecommendation.successMetrics,
                riskAssessment: this.assessActionRisks(optimizedAction, context)
            };
        } catch (error) {
            console.error('Error recommending next best action:', error);
            return this.getFallbackActionRecommendation(customerId, context);
        }
    }

    async detectBehaviorAnomalies(customerId, behaviorData) {
        try {
            // Establish baseline behavior patterns
            const baseline = this.establishBaseline(behaviorData.historical);
            
            // Analyze current behavior against baseline
            const anomalies = this.detectAnomalies(behaviorData.current, baseline);
            
            // Use AI to interpret anomalies
            const aiInterpretation = await this.interpretAnomaliesWithAI(customerId, anomalies, behaviorData);
            
            return {
                customerId,
                anomaliesDetected: anomalies.length > 0,
                anomalies: anomalies.map(anomaly => ({
                    ...anomaly,
                    interpretation: aiInterpretation.interpretations[anomaly.id],
                    severity: this.calculateAnomalySeverity(anomaly, baseline),
                    actionRequired: this.determineActionRequired(anomaly)
                })),
                overallRiskScore: this.calculateOverallRiskScore(anomalies),
                recommendedActions: aiInterpretation.recommendedActions,
                monitoringPlan: this.createAnomalyMonitoringPlan(anomalies)
            };
        } catch (error) {
            console.error('Error detecting anomalies:', error);
            return { customerId, anomaliesDetected: false, anomalies: [] };
        }
    }

    async analyzeSentimentAndEmotion(text, context = {}) {
        try {
            // Use Gemini AI for advanced sentiment analysis
            const sentimentAnalysis = await this.geminiAI.analyzeSentimentAndEmotion(text, context);
            
            // Extract emotional intelligence insights
            const emotionalIntelligence = this.extractEmotionalIntelligence(sentimentAnalysis);
            
            // Generate response recommendations
            const responseRecommendations = await this.generateResponseRecommendations(sentimentAnalysis, context);
            
            return {
                ...sentimentAnalysis,
                emotionalIntelligence,
                responseRecommendations,
                escalationTriggers: this.identifyEscalationTriggers(sentimentAnalysis),
                personalizedApproach: this.recommendPersonalizedApproach(sentimentAnalysis, context)
            };
        } catch (error) {
            console.error('Error analyzing sentiment:', error);
            return this.getFallbackSentimentAnalysis(text);
        }
    }

    // CLV Prediction Methods
    extractCLVFeatures(customerData) {
        return {
            monthlySpend: customerData.monthlySpend || 0,
            usageConsistency: this.calculateUsageConsistency(customerData.usage),
            productAdoption: this.calculateProductAdoption(customerData.features),
            supportInteractions: this.calculateSupportInteractionScore(customerData.tickets),
            satisfactionScore: customerData.satisfactionScore || 3,
            accountAge: customerData.accountAge || 0,
            contractType: customerData.contractType || 'monthly',
            industrySegment: customerData.industry || 'unknown',
            companySize: customerData.companySize || 'small',
            paymentHistory: this.analyzePaymentHistory(customerData.billing),
            referralActivity: customerData.referrals || 0,
            upsellHistory: customerData.upsells || []
        };
    }

    calculateBaseCLV(features) {
        const monthlyValue = features.monthlySpend;
        const retentionRate = this.calculateRetentionRate(features);
        const growthRate = this.calculateGrowthRate(features);
        
        // Basic CLV formula with growth
        const clv12Month = monthlyValue * 12 * retentionRate * (1 + growthRate);
        const clv24Month = monthlyValue * 24 * Math.pow(retentionRate, 2) * Math.pow(1 + growthRate, 2);
        const clv36Month = monthlyValue * 36 * Math.pow(retentionRate, 3) * Math.pow(1 + growthRate, 3);
        
        return {
            clv12Month,
            clv24Month,
            clv36Month,
            lifetimeValue: clv36Month * 1.5, // Extended lifetime estimate
            confidence: 0.7
        };
    }

    combineCLVPredictions(baseCLV, aiPrediction) {
        // Weight: 40% traditional model, 60% AI prediction
        return {
            clv12Month: (baseCLV.clv12Month * 0.4) + (aiPrediction.clv12Month * 0.6),
            clv24Month: (baseCLV.clv24Month * 0.4) + (aiPrediction.clv24Month * 0.6),
            clv36Month: (baseCLV.clv36Month * 0.4) + (aiPrediction.clv36Month * 0.6),
            lifetimeValue: (baseCLV.lifetimeValue * 0.4) + (aiPrediction.clv36Month * 1.5 * 0.6),
            confidence: Math.max(baseCLV.confidence, aiPrediction.confidence)
        };
    }

    // Lead Scoring Methods
    extractLeadFeatures(leadData) {
        const features = {
            demographicFit: this.calculateDemographicFit(leadData),
            behavioralSignals: this.analyzeBehavioralSignals(leadData),
            engagementLevel: this.calculateEngagementLevel(leadData),
            companyProfile: this.analyzeCompanyProfile(leadData),
            timingIndicators: this.analyzeTimingIndicators(leadData),
            sourceQuality: this.assessSourceQuality(leadData.source),
            contentInteraction: this.analyzeContentInteraction(leadData.interactions),
            socialPresence: this.analyzeSocialPresence(leadData.social)
        };
        
        // Identify top contributing factors
        features.topFactors = Object.entries(features)
            .sort(([,a], [,b]) => b - a)
            .slice(0, 3)
            .map(([factor, score]) => ({ factor, score }));
        
        return features;
    }

    calculateBaseLeadScore(features) {
        let score = 0;
        
        // Apply weighted scoring
        Object.entries(this.featureImportance.leadScoring).forEach(([feature, weight]) => {
            if (features[feature] !== undefined) {
                score += (features[feature] * weight * 100);
            }
        });
        
        // Apply bonus scoring for exceptional factors
        if (features.behavioralSignals > 0.8 && features.engagementLevel > 0.7) {
            score += 10; // High engagement bonus
        }
        
        if (features.timingIndicators > 0.8) {
            score += 15; // Timing urgency bonus
        }
        
        return Math.min(100, Math.max(0, score));
    }

    async analyzeLeadWithAI(leadId, leadData) {
        const prompt = `Analyze this lead for conversion potential:

LEAD DATA:
- Company: ${leadData.company || 'Unknown'}
- Industry: ${leadData.industry || 'Unknown'}
- Size: ${leadData.companySize || 'Unknown'}
- Budget: ${leadData.budget || 'Unknown'}
- Timeline: ${leadData.timeline || 'Unknown'}
- Pain Points: ${leadData.painPoints || 'Unknown'}
- Current Solution: ${leadData.currentSolution || 'Unknown'}

ENGAGEMENT HISTORY:
${leadData.interactions?.slice(-5).map(i => `- ${i.type}: ${i.description}`).join('\n') || 'No interactions'}

BEHAVIORAL SIGNALS:
- Website visits: ${leadData.websiteVisits || 0}
- Content downloads: ${leadData.contentDownloads || 0}
- Email engagement: ${leadData.emailEngagement || 'Unknown'}
- Demo requests: ${leadData.demoRequests || 0}

Provide comprehensive lead analysis:

Return JSON:
{
  "score": 0,
  "confidence": 0.0,
  "readinessToClose": 0.0,
  "timeToConversion": "days_estimate",
  "conversionProbability": 0.0,
  "insights": [
    "key_insight_1",
    "key_insight_2"
  ],
  "competitiveThreats": ["threat1"],
  "urgencyIndicators": ["indicator1"],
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
            console.error('Error analyzing lead with AI:', error);
        }

        return {
            score: 50,
            confidence: 0.5,
            readinessToClose: 0.3,
            timeToConversion: '30-60 days',
            conversionProbability: 0.4,
            insights: ['Moderate engagement level'],
            competitiveThreats: [],
            urgencyIndicators: [],
            recommendedApproach: 'nurture_sequence'
        };
    }

    // Utility Methods
    calculateUsageConsistency(usageData) {
        if (!usageData || usageData.length < 4) return 0.5;
        
        const mean = usageData.reduce((a, b) => a + b, 0) / usageData.length;
        const variance = usageData.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / usageData.length;
        const coefficient = variance > 0 ? Math.sqrt(variance) / mean : 0;
        
        return Math.max(0, 1 - coefficient); // Lower coefficient = higher consistency
    }

    calculateProductAdoption(featureUsage) {
        if (!featureUsage) return 0.3;
        
        const totalFeatures = Object.keys(featureUsage).length;
        const usedFeatures = Object.values(featureUsage).filter(usage => usage > 0).length;
        
        return totalFeatures > 0 ? usedFeatures / totalFeatures : 0.3;
    }

    calculateSupportInteractionScore(tickets) {
        if (!tickets || tickets.length === 0) return 0.8; // No tickets is good
        
        const recentTickets = tickets.filter(t => 
            new Date(t.created) > new Date(Date.now() - 90 * 24 * 60 * 60 * 1000)
        );
        
        const avgResolutionTime = recentTickets.reduce((sum, ticket) => 
            sum + (ticket.resolutionTime || 24), 0) / Math.max(1, recentTickets.length);
        
        const satisfactionScore = recentTickets.reduce((sum, ticket) => 
            sum + (ticket.satisfactionRating || 3), 0) / Math.max(1, recentTickets.length);
        
        // Lower ticket count and higher satisfaction = better score
        const ticketPenalty = Math.min(0.5, recentTickets.length * 0.1);
        const satisfactionBonus = (satisfactionScore - 3) * 0.1;
        
        return Math.max(0, Math.min(1, 0.8 - ticketPenalty + satisfactionBonus));
    }

    calculateRetentionRate(features) {
        let retentionRate = 0.8; // Base retention rate
        
        // Adjust based on features
        if (features.satisfactionScore > 4) retentionRate += 0.1;
        if (features.productAdoption > 0.7) retentionRate += 0.05;
        if (features.usageConsistency > 0.8) retentionRate += 0.05;
        if (features.supportInteractions > 0.7) retentionRate += 0.05;
        
        return Math.min(0.95, retentionRate);
    }

    calculateGrowthRate(features) {
        let growthRate = 0.02; // Base 2% monthly growth
        
        // Adjust based on features
        if (features.upsellHistory.length > 0) growthRate += 0.03;
        if (features.referralActivity > 0) growthRate += 0.02;
        if (features.productAdoption > 0.8) growthRate += 0.02;
        
        return Math.min(0.1, growthRate);
    }

    segmentCustomer(clvPrediction) {
        const clv12 = clvPrediction.clv12Month;
        
        if (clv12 >= 50000) return 'enterprise';
        if (clv12 >= 20000) return 'high_value';
        if (clv12 >= 5000) return 'mid_market';
        if (clv12 >= 1000) return 'small_business';
        return 'starter';
    }

    getLeadGrade(score) {
        if (score >= 90) return 'A+';
        if (score >= 80) return 'A';
        if (score >= 70) return 'B+';
        if (score >= 60) return 'B';
        if (score >= 50) return 'C+';
        if (score >= 40) return 'C';
        return 'D';
    }

    // Fallback methods
    getFallbackCLVPrediction(customerId, customerData) {
        const monthlySpend = customerData.monthlySpend || 100;
        return {
            customerId,
            predictions: {
                clv12Month: monthlySpend * 12 * 0.8,
                clv24Month: monthlySpend * 24 * 0.6,
                clv36Month: monthlySpend * 36 * 0.5,
                lifetimeValue: monthlySpend * 36 * 0.75
            },
            confidence: 0.3,
            growthPotential: 'medium',
            keyDrivers: ['usage_consistency'],
            riskFactors: ['data_insufficient'],
            recommendations: []
        };
    }

    getFallbackLeadScore(leadId, leadData) {
        return {
            leadId,
            score: 50,
            grade: 'C+',
            confidence: 0.3,
            readinessToClose: 0.3,
            timeToConversion: '60-90 days',
            conversionProbability: 0.3,
            keyFactors: [],
            aiInsights: {},
            recommendedActions: []
        };
    }

    getFallbackActionRecommendation(customerId, context) {
        return {
            customerId,
            recommendedAction: {
                action: 'send_check_in_email',
                channel: 'email',
                timing: 'within_days',
                personalization: {
                    message: 'How can we help you succeed?',
                    tone: 'friendly'
                }
            },
            confidence: 0.3,
            reasoning: ['Fallback recommendation'],
            successMetrics: ['email_open_rate']
        };
    }

    getFallbackSentimentAnalysis(text) {
        return {
            sentiment: 'neutral',
            sentimentScore: 0.0,
            confidence: 0.3,
            emotions: [],
            urgency: 0.3,
            frustrationLevel: 0.2,
            recommendedTone: 'professional'
        };
    }
}

module.exports = PredictiveAnalyticsEngine;
