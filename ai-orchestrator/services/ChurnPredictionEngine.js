const AdvancedGeminiAI = require('./AdvancedGeminiAI');

class ChurnPredictionEngine {
    constructor(geminiApiKey) {
        this.geminiAI = new AdvancedGeminiAI(geminiApiKey);
        this.churnModels = new Map();
        this.riskThresholds = {
            low: 0.3,
            medium: 0.6,
            high: 0.8,
            critical: 0.9
        };
        this.featureWeights = {
            usageDecline: 0.25,
            supportTickets: 0.20,
            paymentIssues: 0.15,
            satisfactionDrop: 0.15,
            engagementDecline: 0.10,
            competitorMentions: 0.10,
            contractExpiry: 0.05
        };
    }

    async predictChurnRisk(customerId, customerData) {
        try {
            // Extract churn signals
            const churnSignals = await this.extractChurnSignals(customerData);
            
            // Calculate base risk score using weighted features
            const baseRiskScore = this.calculateBaseRiskScore(churnSignals);
            
            // Enhance with Gemini AI analysis
            const aiAnalysis = await this.geminiAI.analyzeChurnRisk(customerId, customerData);
            
            // Combine traditional ML with AI insights
            const finalRiskScore = this.combineRiskScores(baseRiskScore, aiAnalysis.churnRisk);
            
            // Generate intervention recommendations
            const interventions = await this.generateInterventions(finalRiskScore, churnSignals, aiAnalysis);
            
            return {
                customerId,
                riskScore: finalRiskScore,
                riskLevel: this.getRiskLevel(finalRiskScore),
                churnSignals,
                aiInsights: aiAnalysis,
                interventions,
                confidence: this.calculateConfidence(churnSignals, customerData),
                timeToChurn: this.predictTimeToChurn(finalRiskScore, churnSignals),
                preventionActions: interventions.actions,
                monitoringPlan: this.createMonitoringPlan(finalRiskScore)
            };
        } catch (error) {
            console.error('Error predicting churn risk:', error);
            return this.getFallbackPrediction(customerId);
        }
    }

    async extractChurnSignals(customerData) {
        const signals = {
            // Usage patterns
            usageDecline: this.calculateUsageDecline(customerData.usage),
            loginFrequencyDrop: this.calculateLoginFrequencyDrop(customerData.logins),
            featureAbandonmentRate: this.calculateFeatureAbandonmentRate(customerData.featureUsage),
            
            // Support indicators
            supportTicketIncrease: this.calculateSupportTicketIncrease(customerData.tickets),
            unresolvedIssues: this.countUnresolvedIssues(customerData.tickets),
            escalationFrequency: this.calculateEscalationFrequency(customerData.tickets),
            
            // Financial indicators
            paymentDelays: this.analyzePaymentDelays(customerData.billing),
            invoiceDisputes: this.countInvoiceDisputes(customerData.billing),
            downgrades: this.detectDowngrades(customerData.subscriptions),
            
            // Engagement indicators
            emailEngagementDrop: this.calculateEmailEngagementDrop(customerData.marketing),
            webinarAttendanceDrop: this.calculateWebinarAttendanceDrop(customerData.events),
            communityParticipationDrop: this.calculateCommunityParticipationDrop(customerData.community),
            
            // Satisfaction indicators
            npsDecline: this.calculateNPSDecline(customerData.surveys),
            negativeReviews: this.countNegativeReviews(customerData.reviews),
            complaintFrequency: this.calculateComplaintFrequency(customerData.feedback),
            
            // Competitive indicators
            competitorMentions: this.detectCompetitorMentions(customerData.interactions),
            priceComparisons: this.detectPriceComparisons(customerData.interactions),
            alternativeSeeking: this.detectAlternativeSeeking(customerData.interactions),
            
            // Relationship indicators
            championTurnover: this.detectChampionTurnover(customerData.contacts),
            stakeholderEngagement: this.calculateStakeholderEngagement(customerData.contacts),
            communicationGaps: this.detectCommunicationGaps(customerData.interactions)
        };

        // Add temporal patterns
        signals.seasonalPatterns = this.analyzeSeasonalPatterns(customerData);
        signals.trendAnalysis = this.analyzeTrends(customerData);
        
        return signals;
    }

    calculateBaseRiskScore(churnSignals) {
        let riskScore = 0;
        
        // Apply weighted scoring
        Object.entries(this.featureWeights).forEach(([feature, weight]) => {
            if (churnSignals[feature] !== undefined) {
                riskScore += (churnSignals[feature] * weight);
            }
        });
        
        // Apply signal combinations that increase risk
        if (churnSignals.usageDecline > 0.5 && churnSignals.supportTicketIncrease > 0.6) {
            riskScore += 0.15; // Usage decline + support issues
        }
        
        if (churnSignals.paymentDelays > 0 && churnSignals.satisfactionDrop > 0.4) {
            riskScore += 0.12; // Payment issues + dissatisfaction
        }
        
        if (churnSignals.competitorMentions > 2 && churnSignals.priceComparisons > 1) {
            riskScore += 0.18; // Active competitor evaluation
        }
        
        return Math.min(1.0, riskScore);
    }

    combineRiskScores(baseScore, aiScore) {
        // Weighted combination: 60% traditional ML, 40% AI insights
        return (baseScore * 0.6) + (aiScore * 0.4);
    }

    async generateInterventions(riskScore, churnSignals, aiAnalysis) {
        const interventionPrompt = `Generate targeted churn prevention interventions:

RISK SCORE: ${riskScore} (${this.getRiskLevel(riskScore)})

TOP CHURN SIGNALS:
${Object.entries(churnSignals)
    .sort(([,a], [,b]) => b - a)
    .slice(0, 5)
    .map(([signal, value]) => `- ${signal}: ${value}`)
    .join('\n')}

AI INSIGHTS: ${JSON.stringify(aiAnalysis)}

Create a comprehensive intervention strategy with:
1. Immediate actions (0-24 hours)
2. Short-term actions (1-7 days)
3. Long-term retention strategy (1-3 months)

Return JSON:
{
  "strategy": "intervention_strategy_name",
  "urgency": "immediate|high|medium|low",
  "actions": [
    {
      "type": "action_type",
      "timeline": "immediate|short_term|long_term",
      "priority": "critical|high|medium|low",
      "description": "specific_action",
      "owner": "team_responsible",
      "expectedImpact": "high|medium|low",
      "successMetrics": ["metric1", "metric2"]
    }
  ],
  "personalizedMessage": "customer_specific_message",
  "offerRecommendation": "special_offer_if_applicable",
  "escalationPath": "escalation_strategy"
}`;

        try {
            const result = await this.geminiAI.model.generateContent(interventionPrompt);
            const response = result.response.text();
            
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
        } catch (error) {
            console.error('Error generating interventions:', error);
        }

        return this.getDefaultInterventions(riskScore);
    }

    getRiskLevel(riskScore) {
        if (riskScore >= this.riskThresholds.critical) return 'critical';
        if (riskScore >= this.riskThresholds.high) return 'high';
        if (riskScore >= this.riskThresholds.medium) return 'medium';
        return 'low';
    }

    calculateConfidence(churnSignals, customerData) {
        let confidence = 0.5;
        
        // Increase confidence based on data completeness
        const dataCompleteness = this.assessDataCompleteness(customerData);
        confidence += (dataCompleteness * 0.3);
        
        // Increase confidence based on signal consistency
        const signalConsistency = this.assessSignalConsistency(churnSignals);
        confidence += (signalConsistency * 0.2);
        
        return Math.min(1.0, confidence);
    }

    predictTimeToChurn(riskScore, churnSignals) {
        if (riskScore >= 0.9) return '0-30 days';
        if (riskScore >= 0.7) return '30-90 days';
        if (riskScore >= 0.5) return '90-180 days';
        if (riskScore >= 0.3) return '180-365 days';
        return '365+ days';
    }

    createMonitoringPlan(riskScore) {
        const urgency = this.getRiskLevel(riskScore);
        
        const monitoringPlans = {
            critical: {
                frequency: 'daily',
                metrics: ['usage', 'support_tickets', 'payment_status', 'satisfaction'],
                alerts: ['immediate_escalation', 'executive_notification'],
                reviewCycle: 'weekly'
            },
            high: {
                frequency: 'every_2_days',
                metrics: ['usage', 'engagement', 'support_tickets'],
                alerts: ['team_notification', 'manager_alert'],
                reviewCycle: 'bi_weekly'
            },
            medium: {
                frequency: 'weekly',
                metrics: ['usage_trends', 'satisfaction_scores'],
                alerts: ['automated_check_in'],
                reviewCycle: 'monthly'
            },
            low: {
                frequency: 'monthly',
                metrics: ['overall_health_score'],
                alerts: ['quarterly_review'],
                reviewCycle: 'quarterly'
            }
        };

        return monitoringPlans[urgency] || monitoringPlans.low;
    }

    // Feature calculation methods
    calculateUsageDecline(usageData) {
        if (!usageData || usageData.length < 8) return 0;
        
        const recent4Weeks = usageData.slice(-4).reduce((a, b) => a + b, 0);
        const previous4Weeks = usageData.slice(-8, -4).reduce((a, b) => a + b, 0);
        
        if (previous4Weeks === 0) return 0;
        return Math.max(0, (previous4Weeks - recent4Weeks) / previous4Weeks);
    }

    calculateLoginFrequencyDrop(loginData) {
        if (!loginData || loginData.length < 14) return 0;
        
        const recentLogins = loginData.slice(-7).length;
        const previousLogins = loginData.slice(-14, -7).length;
        
        if (previousLogins === 0) return 0;
        return Math.max(0, (previousLogins - recentLogins) / previousLogins);
    }

    calculateFeatureAbandonmentRate(featureUsage) {
        if (!featureUsage) return 0;
        
        const totalFeatures = Object.keys(featureUsage).length;
        const abandonedFeatures = Object.values(featureUsage).filter(usage => usage === 0).length;
        
        return totalFeatures > 0 ? abandonedFeatures / totalFeatures : 0;
    }

    calculateSupportTicketIncrease(tickets) {
        if (!tickets) return 0;
        
        const recentTickets = tickets.filter(t => 
            new Date(t.created) > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
        ).length;
        
        const previousTickets = tickets.filter(t => {
            const created = new Date(t.created);
            const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
            const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
            return created <= thirtyDaysAgo && created > sixtyDaysAgo;
        }).length;
        
        if (previousTickets === 0) return recentTickets > 0 ? 1 : 0;
        return Math.min(1, recentTickets / previousTickets);
    }

    countUnresolvedIssues(tickets) {
        if (!tickets) return 0;
        return tickets.filter(t => t.status === 'open' || t.status === 'pending').length / Math.max(1, tickets.length);
    }

    calculateEscalationFrequency(tickets) {
        if (!tickets) return 0;
        const escalatedTickets = tickets.filter(t => t.escalated === true).length;
        return tickets.length > 0 ? escalatedTickets / tickets.length : 0;
    }

    analyzePaymentDelays(billingData) {
        if (!billingData || !billingData.payments) return 0;
        const delayedPayments = billingData.payments.filter(p => p.daysLate > 0).length;
        return billingData.payments.length > 0 ? delayedPayments / billingData.payments.length : 0;
    }

    countInvoiceDisputes(billingData) {
        if (!billingData) return 0;
        return billingData.disputes || 0;
    }

    detectDowngrades(subscriptions) {
        if (!subscriptions) return 0;
        return subscriptions.filter(s => s.changeType === 'downgrade').length;
    }

    calculateEmailEngagementDrop(marketingData) {
        if (!marketingData || !marketingData.emailMetrics) return 0;
        
        const recent = marketingData.emailMetrics.slice(-4);
        const previous = marketingData.emailMetrics.slice(-8, -4);
        
        if (previous.length === 0) return 0;
        
        const recentEngagement = recent.reduce((a, b) => a + (b.opens + b.clicks), 0) / recent.length;
        const previousEngagement = previous.reduce((a, b) => a + (b.opens + b.clicks), 0) / previous.length;
        
        if (previousEngagement === 0) return 0;
        return Math.max(0, (previousEngagement - recentEngagement) / previousEngagement);
    }

    calculateWebinarAttendanceDrop(eventData) {
        if (!eventData) return 0;
        // Implementation for webinar attendance analysis
        return 0;
    }

    calculateCommunityParticipationDrop(communityData) {
        if (!communityData) return 0;
        // Implementation for community participation analysis
        return 0;
    }

    calculateNPSDecline(surveyData) {
        if (!surveyData || surveyData.length < 2) return 0;
        
        const recentNPS = surveyData.slice(-3).reduce((a, b) => a + b.nps, 0) / 3;
        const previousNPS = surveyData.slice(-6, -3).reduce((a, b) => a + b.nps, 0) / 3;
        
        return Math.max(0, (previousNPS - recentNPS) / 10); // Normalize to 0-1
    }

    countNegativeReviews(reviewData) {
        if (!reviewData) return 0;
        const negativeReviews = reviewData.filter(r => r.rating <= 2).length;
        return reviewData.length > 0 ? negativeReviews / reviewData.length : 0;
    }

    calculateComplaintFrequency(feedbackData) {
        if (!feedbackData) return 0;
        const complaints = feedbackData.filter(f => f.type === 'complaint').length;
        return feedbackData.length > 0 ? complaints / feedbackData.length : 0;
    }

    detectCompetitorMentions(interactions) {
        if (!interactions) return 0;
        const competitors = ['competitor', 'alternative', 'switch', 'replace', 'better option'];
        return interactions.filter(i => 
            competitors.some(comp => i.content.toLowerCase().includes(comp))
        ).length;
    }

    detectPriceComparisons(interactions) {
        if (!interactions) return 0;
        const priceKeywords = ['cheaper', 'expensive', 'cost', 'price', 'budget', 'affordable'];
        return interactions.filter(i => 
            priceKeywords.some(keyword => i.content.toLowerCase().includes(keyword))
        ).length;
    }

    detectAlternativeSeeking(interactions) {
        if (!interactions) return 0;
        const alternativeKeywords = ['looking for', 'considering', 'evaluating', 'comparing'];
        return interactions.filter(i => 
            alternativeKeywords.some(keyword => i.content.toLowerCase().includes(keyword))
        ).length;
    }

    detectChampionTurnover(contacts) {
        if (!contacts) return 0;
        const champions = contacts.filter(c => c.role === 'champion' || c.influence === 'high');
        const recentTurnover = champions.filter(c => c.status === 'inactive' || c.leftCompany).length;
        return champions.length > 0 ? recentTurnover / champions.length : 0;
    }

    calculateStakeholderEngagement(contacts) {
        if (!contacts) return 0;
        const activeStakeholders = contacts.filter(c => c.lastEngagement && 
            new Date(c.lastEngagement) > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
        ).length;
        return contacts.length > 0 ? activeStakeholders / contacts.length : 0;
    }

    detectCommunicationGaps(interactions) {
        if (!interactions || interactions.length === 0) return 1;
        
        const lastInteraction = new Date(interactions[interactions.length - 1].timestamp);
        const daysSinceLastInteraction = (Date.now() - lastInteraction.getTime()) / (24 * 60 * 60 * 1000);
        
        return Math.min(1, daysSinceLastInteraction / 30); // Normalize to 30 days
    }

    analyzeSeasonalPatterns(customerData) {
        // Implementation for seasonal pattern analysis
        return {
            hasSeasonalPattern: false,
            currentSeasonImpact: 0,
            expectedSeasonalChurn: 0
        };
    }

    analyzeTrends(customerData) {
        // Implementation for trend analysis
        return {
            overallTrend: 'stable',
            trendStrength: 0.5,
            projectedDirection: 'neutral'
        };
    }

    assessDataCompleteness(customerData) {
        const requiredFields = ['usage', 'tickets', 'billing', 'interactions', 'satisfaction'];
        const availableFields = requiredFields.filter(field => customerData[field] && customerData[field].length > 0);
        return availableFields.length / requiredFields.length;
    }

    assessSignalConsistency(churnSignals) {
        const signals = Object.values(churnSignals).filter(s => typeof s === 'number');
        if (signals.length === 0) return 0;
        
        const mean = signals.reduce((a, b) => a + b, 0) / signals.length;
        const variance = signals.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / signals.length;
        
        return Math.max(0, 1 - Math.sqrt(variance)); // Lower variance = higher consistency
    }

    getDefaultInterventions(riskScore) {
        const urgency = this.getRiskLevel(riskScore);
        
        const defaultInterventions = {
            critical: {
                strategy: 'emergency_retention',
                urgency: 'immediate',
                actions: [
                    {
                        type: 'executive_outreach',
                        timeline: 'immediate',
                        priority: 'critical',
                        description: 'Executive-level customer call within 4 hours',
                        owner: 'customer_success_executive',
                        expectedImpact: 'high',
                        successMetrics: ['call_completed', 'issues_identified']
                    }
                ]
            },
            high: {
                strategy: 'proactive_intervention',
                urgency: 'high',
                actions: [
                    {
                        type: 'success_manager_outreach',
                        timeline: 'short_term',
                        priority: 'high',
                        description: 'Dedicated success manager check-in call',
                        owner: 'customer_success_manager',
                        expectedImpact: 'medium',
                        successMetrics: ['satisfaction_improvement', 'issue_resolution']
                    }
                ]
            },
            medium: {
                strategy: 'engagement_boost',
                urgency: 'medium',
                actions: [
                    {
                        type: 'value_demonstration',
                        timeline: 'short_term',
                        priority: 'medium',
                        description: 'Share success stories and ROI analysis',
                        owner: 'customer_success_team',
                        expectedImpact: 'medium',
                        successMetrics: ['engagement_increase', 'feature_adoption']
                    }
                ]
            },
            low: {
                strategy: 'monitoring',
                urgency: 'low',
                actions: [
                    {
                        type: 'automated_check_in',
                        timeline: 'long_term',
                        priority: 'low',
                        description: 'Automated health check and survey',
                        owner: 'automation_system',
                        expectedImpact: 'low',
                        successMetrics: ['response_rate', 'health_score']
                    }
                ]
            }
        };

        return defaultInterventions[urgency] || defaultInterventions.low;
    }

    getFallbackPrediction(customerId) {
        return {
            customerId,
            riskScore: 0.5,
            riskLevel: 'medium',
            churnSignals: {},
            aiInsights: {},
            interventions: this.getDefaultInterventions(0.5),
            confidence: 0.3,
            timeToChurn: '90-180 days',
            preventionActions: [],
            monitoringPlan: this.createMonitoringPlan(0.5)
        };
    }
}

module.exports = ChurnPredictionEngine;
