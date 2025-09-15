const AdvancedGeminiAI = require('./AdvancedGeminiAI');
const SentimentAnalysisEngine = require('./SentimentAnalysisEngine');
const BehavioralAnalyticsEngine = require('./BehavioralAnalyticsEngine');

class AnomalyDetectionEngine {
    constructor(geminiApiKey) {
        this.geminiAI = new AdvancedGeminiAI(geminiApiKey);
        this.sentimentEngine = new SentimentAnalysisEngine(geminiApiKey);
        this.behaviorEngine = new BehavioralAnalyticsEngine(geminiApiKey);
        
        // Anomaly detection thresholds
        this.thresholds = {
            usage: {
                frequency_drop: 0.5,  // 50% drop in usage frequency
                duration_drop: 0.4,   // 40% drop in session duration
                feature_abandonment: 0.3, // 30% drop in feature usage
                consistency_drop: 0.6  // 60% drop in usage consistency
            },
            engagement: {
                content_interaction_drop: 0.4,
                support_ticket_spike: 3.0, // 3x increase in tickets
                negative_sentiment_spike: 0.7,
                response_rate_drop: 0.5
            },
            business: {
                revenue_drop: 0.2,    // 20% revenue drop
                churn_risk_spike: 0.8, // Churn risk above 80%
                payment_delay: 7,     // Payment delay > 7 days
                downgrade_pattern: 2  // 2+ downgrades in sequence
            },
            system: {
                error_rate_spike: 0.1,    // Error rate > 10%
                response_time_spike: 2.0, // 2x increase in response time
                availability_drop: 0.95,  // Availability < 95%
                concurrent_users_spike: 1.5 // 1.5x spike in concurrent users
            }
        };

        // Anomaly severity levels
        this.severityLevels = {
            critical: { score: 0.9, response_time: 'immediate', escalation: 'manager' },
            high: { score: 0.7, response_time: 'within_hour', escalation: 'senior_agent' },
            medium: { score: 0.5, response_time: 'within_day', escalation: 'agent' },
            low: { score: 0.3, response_time: 'within_week', escalation: 'automated' }
        };

        // Anomaly patterns and their implications
        this.anomalyPatterns = {
            sudden_usage_drop: {
                implications: ['potential_churn', 'technical_issue', 'competitor_switch'],
                investigation_steps: ['check_technical_issues', 'analyze_competitor_activity', 'reach_out_proactively']
            },
            support_ticket_surge: {
                implications: ['product_issue', 'user_confusion', 'feature_bug'],
                investigation_steps: ['analyze_ticket_patterns', 'check_recent_releases', 'escalate_to_product_team']
            },
            payment_anomalies: {
                implications: ['financial_distress', 'billing_issue', 'card_expiry'],
                investigation_steps: ['verify_billing_info', 'check_payment_methods', 'offer_payment_assistance']
            },
            sentiment_deterioration: {
                implications: ['service_dissatisfaction', 'unresolved_issues', 'competitive_pressure'],
                investigation_steps: ['analyze_recent_interactions', 'schedule_satisfaction_call', 'review_service_quality']
            }
        };

        // Real-time monitoring windows
        this.monitoringWindows = {
            realtime: 5,      // 5 minutes
            short_term: 60,   // 1 hour
            medium_term: 1440, // 24 hours
            long_term: 10080  // 7 days
        };

        // Baseline calculation periods
        this.baselinePeriods = {
            usage: 30,        // 30 days
            engagement: 14,   // 14 days
            business: 90,     // 90 days
            system: 7         // 7 days
        };
    }

    async detectAnomalies(customerId, currentData, historicalData) {
        try {
            // Establish baselines for different metrics
            const baselines = this.establishBaselines(historicalData);
            
            // Detect anomalies across different dimensions
            const usageAnomalies = this.detectUsageAnomalies(currentData.usage, baselines.usage);
            const engagementAnomalies = this.detectEngagementAnomalies(currentData.engagement, baselines.engagement);
            const businessAnomalies = this.detectBusinessAnomalies(currentData.business, baselines.business);
            const systemAnomalies = this.detectSystemAnomalies(currentData.system, baselines.system);
            
            // Combine all anomalies
            const allAnomalies = [
                ...usageAnomalies,
                ...engagementAnomalies,
                ...businessAnomalies,
                ...systemAnomalies
            ];
            
            // Score and prioritize anomalies
            const scoredAnomalies = await this.scoreAnomalies(allAnomalies, currentData);
            
            // Get AI interpretation of anomalies
            const aiInterpretation = await this.getAIAnomalyInterpretation(customerId, scoredAnomalies, currentData);
            
            // Generate response recommendations
            const responseRecommendations = await this.generateAnomalyResponse(scoredAnomalies, aiInterpretation);
            
            // Create monitoring alerts
            const monitoringAlerts = this.createMonitoringAlerts(scoredAnomalies);
            
            return {
                customerId,
                timestamp: new Date().toISOString(),
                anomaliesDetected: scoredAnomalies.length > 0,
                totalAnomalies: scoredAnomalies.length,
                highSeverityCount: scoredAnomalies.filter(a => a.severity === 'critical' || a.severity === 'high').length,
                anomalies: scoredAnomalies,
                aiInterpretation,
                responseRecommendations,
                monitoringAlerts,
                overallRiskScore: this.calculateOverallRiskScore(scoredAnomalies),
                baselines,
                nextCheckTime: this.calculateNextCheckTime(scoredAnomalies)
            };
        } catch (error) {
            console.error('Error detecting anomalies:', error);
            return this.getFallbackAnomalyDetection(customerId);
        }
    }

    establishBaselines(historicalData) {
        return {
            usage: this.calculateUsageBaseline(historicalData.usage || []),
            engagement: this.calculateEngagementBaseline(historicalData.engagement || []),
            business: this.calculateBusinessBaseline(historicalData.business || []),
            system: this.calculateSystemBaseline(historicalData.system || [])
        };
    }

    detectUsageAnomalies(currentUsage, baseline) {
        const anomalies = [];

        // Check usage frequency anomaly
        if (currentUsage.frequency < baseline.frequency * (1 - this.thresholds.usage.frequency_drop)) {
            anomalies.push({
                type: 'usage_frequency_drop',
                category: 'usage',
                current: currentUsage.frequency,
                baseline: baseline.frequency,
                deviation: (baseline.frequency - currentUsage.frequency) / baseline.frequency,
                description: 'Significant drop in usage frequency detected',
                timestamp: new Date().toISOString()
            });
        }

        // Check session duration anomaly
        if (currentUsage.averageDuration < baseline.averageDuration * (1 - this.thresholds.usage.duration_drop)) {
            anomalies.push({
                type: 'session_duration_drop',
                category: 'usage',
                current: currentUsage.averageDuration,
                baseline: baseline.averageDuration,
                deviation: (baseline.averageDuration - currentUsage.averageDuration) / baseline.averageDuration,
                description: 'Significant drop in session duration detected',
                timestamp: new Date().toISOString()
            });
        }

        // Check feature usage anomaly
        if (currentUsage.featureUsage < baseline.featureUsage * (1 - this.thresholds.usage.feature_abandonment)) {
            anomalies.push({
                type: 'feature_abandonment',
                category: 'usage',
                current: currentUsage.featureUsage,
                baseline: baseline.featureUsage,
                deviation: (baseline.featureUsage - currentUsage.featureUsage) / baseline.featureUsage,
                description: 'Feature abandonment pattern detected',
                timestamp: new Date().toISOString()
            });
        }

        // Check usage consistency anomaly
        if (currentUsage.consistency < baseline.consistency * (1 - this.thresholds.usage.consistency_drop)) {
            anomalies.push({
                type: 'usage_inconsistency',
                category: 'usage',
                current: currentUsage.consistency,
                baseline: baseline.consistency,
                deviation: (baseline.consistency - currentUsage.consistency) / baseline.consistency,
                description: 'Usage pattern becoming inconsistent',
                timestamp: new Date().toISOString()
            });
        }

        return anomalies;
    }

    detectEngagementAnomalies(currentEngagement, baseline) {
        const anomalies = [];

        // Check content interaction drop
        if (currentEngagement.contentInteraction < baseline.contentInteraction * (1 - this.thresholds.engagement.content_interaction_drop)) {
            anomalies.push({
                type: 'content_engagement_drop',
                category: 'engagement',
                current: currentEngagement.contentInteraction,
                baseline: baseline.contentInteraction,
                deviation: (baseline.contentInteraction - currentEngagement.contentInteraction) / baseline.contentInteraction,
                description: 'Significant drop in content engagement',
                timestamp: new Date().toISOString()
            });
        }

        // Check support ticket spike
        if (currentEngagement.supportTickets > baseline.supportTickets * this.thresholds.engagement.support_ticket_spike) {
            anomalies.push({
                type: 'support_ticket_surge',
                category: 'engagement',
                current: currentEngagement.supportTickets,
                baseline: baseline.supportTickets,
                deviation: (currentEngagement.supportTickets - baseline.supportTickets) / baseline.supportTickets,
                description: 'Unusual spike in support ticket creation',
                timestamp: new Date().toISOString()
            });
        }

        // Check negative sentiment spike
        if (currentEngagement.negativeSentiment > this.thresholds.engagement.negative_sentiment_spike) {
            anomalies.push({
                type: 'negative_sentiment_spike',
                category: 'engagement',
                current: currentEngagement.negativeSentiment,
                baseline: baseline.negativeSentiment || 0.3,
                deviation: currentEngagement.negativeSentiment - (baseline.negativeSentiment || 0.3),
                description: 'Spike in negative sentiment detected',
                timestamp: new Date().toISOString()
            });
        }

        // Check response rate drop
        if (currentEngagement.responseRate < baseline.responseRate * (1 - this.thresholds.engagement.response_rate_drop)) {
            anomalies.push({
                type: 'response_rate_drop',
                category: 'engagement',
                current: currentEngagement.responseRate,
                baseline: baseline.responseRate,
                deviation: (baseline.responseRate - currentEngagement.responseRate) / baseline.responseRate,
                description: 'Customer response rate has dropped significantly',
                timestamp: new Date().toISOString()
            });
        }

        return anomalies;
    }

    detectBusinessAnomalies(currentBusiness, baseline) {
        const anomalies = [];

        // Check revenue drop
        if (currentBusiness.revenue < baseline.revenue * (1 - this.thresholds.business.revenue_drop)) {
            anomalies.push({
                type: 'revenue_decline',
                category: 'business',
                current: currentBusiness.revenue,
                baseline: baseline.revenue,
                deviation: (baseline.revenue - currentBusiness.revenue) / baseline.revenue,
                description: 'Significant revenue decline detected',
                timestamp: new Date().toISOString()
            });
        }

        // Check churn risk spike
        if (currentBusiness.churnRisk > this.thresholds.business.churn_risk_spike) {
            anomalies.push({
                type: 'churn_risk_elevation',
                category: 'business',
                current: currentBusiness.churnRisk,
                baseline: baseline.churnRisk || 0.3,
                deviation: currentBusiness.churnRisk - (baseline.churnRisk || 0.3),
                description: 'Churn risk has elevated to critical levels',
                timestamp: new Date().toISOString()
            });
        }

        // Check payment delays
        if (currentBusiness.paymentDelay > this.thresholds.business.payment_delay) {
            anomalies.push({
                type: 'payment_delay',
                category: 'business',
                current: currentBusiness.paymentDelay,
                baseline: baseline.paymentDelay || 0,
                deviation: currentBusiness.paymentDelay - (baseline.paymentDelay || 0),
                description: 'Payment delay detected',
                timestamp: new Date().toISOString()
            });
        }

        // Check downgrade pattern
        if (currentBusiness.recentDowngrades >= this.thresholds.business.downgrade_pattern) {
            anomalies.push({
                type: 'downgrade_pattern',
                category: 'business',
                current: currentBusiness.recentDowngrades,
                baseline: baseline.recentDowngrades || 0,
                deviation: currentBusiness.recentDowngrades - (baseline.recentDowngrades || 0),
                description: 'Pattern of service downgrades detected',
                timestamp: new Date().toISOString()
            });
        }

        return anomalies;
    }

    detectSystemAnomalies(currentSystem, baseline) {
        const anomalies = [];

        // Check error rate spike
        if (currentSystem.errorRate > this.thresholds.system.error_rate_spike) {
            anomalies.push({
                type: 'error_rate_spike',
                category: 'system',
                current: currentSystem.errorRate,
                baseline: baseline.errorRate || 0.01,
                deviation: currentSystem.errorRate - (baseline.errorRate || 0.01),
                description: 'System error rate has spiked',
                timestamp: new Date().toISOString()
            });
        }

        // Check response time spike
        if (currentSystem.responseTime > baseline.responseTime * this.thresholds.system.response_time_spike) {
            anomalies.push({
                type: 'response_time_spike',
                category: 'system',
                current: currentSystem.responseTime,
                baseline: baseline.responseTime,
                deviation: (currentSystem.responseTime - baseline.responseTime) / baseline.responseTime,
                description: 'System response time has increased significantly',
                timestamp: new Date().toISOString()
            });
        }

        // Check availability drop
        if (currentSystem.availability < this.thresholds.system.availability_drop) {
            anomalies.push({
                type: 'availability_drop',
                category: 'system',
                current: currentSystem.availability,
                baseline: baseline.availability || 0.99,
                deviation: (baseline.availability || 0.99) - currentSystem.availability,
                description: 'System availability has dropped below acceptable levels',
                timestamp: new Date().toISOString()
            });
        }

        return anomalies;
    }

    async scoreAnomalies(anomalies, currentData) {
        const scoredAnomalies = [];

        for (const anomaly of anomalies) {
            const score = this.calculateAnomalyScore(anomaly);
            const severity = this.determineSeverity(score);
            const impact = this.assessImpact(anomaly, currentData);
            const urgency = this.assessUrgency(anomaly, severity);

            scoredAnomalies.push({
                ...anomaly,
                score,
                severity,
                impact,
                urgency,
                pattern: this.identifyPattern(anomaly),
                implications: this.getImplications(anomaly),
                investigationSteps: this.getInvestigationSteps(anomaly)
            });
        }

        // Sort by severity and score
        return scoredAnomalies.sort((a, b) => {
            const severityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
            const severityDiff = severityOrder[b.severity] - severityOrder[a.severity];
            return severityDiff !== 0 ? severityDiff : b.score - a.score;
        });
    }

    async getAIAnomalyInterpretation(customerId, anomalies, currentData) {
        if (anomalies.length === 0) return null;

        const prompt = `Analyze these customer anomalies for comprehensive interpretation:

CUSTOMER ID: ${customerId}

DETECTED ANOMALIES:
${anomalies.map(a => `- ${a.type}: ${a.description} (Severity: ${a.severity}, Score: ${a.score.toFixed(2)})`).join('\n')}

CURRENT DATA CONTEXT:
- Usage Level: ${currentData.usage?.frequency || 'Unknown'}
- Engagement Level: ${currentData.engagement?.contentInteraction || 'Unknown'}
- Business Health: ${currentData.business?.revenue || 'Unknown'}
- System Performance: ${currentData.system?.availability || 'Unknown'}

ANOMALY PATTERNS:
${anomalies.map(a => `- ${a.pattern || 'Unknown pattern'}`).join('\n')}

Provide comprehensive anomaly interpretation:

Return JSON:
{
  "overallAssessment": "assessment_description",
  "rootCauseAnalysis": ["cause1", "cause2"],
  "interconnectedAnomalies": ["connection1", "connection2"],
  "predictedOutcomes": ["outcome1", "outcome2"],
  "riskLevel": "low|medium|high|critical",
  "timeToImpact": "immediate|hours|days|weeks",
  "businessImpact": "impact_description",
  "customerImpact": "impact_description",
  "recommendedActions": [
    {
      "action": "action_name",
      "priority": "urgent|high|medium|low",
      "timeframe": "immediate|hours|days",
      "owner": "role_responsible"
    }
  ],
  "monitoringRecommendations": ["metric1", "metric2"],
  "escalationTriggers": ["trigger1", "trigger2"],
  "confidence": 0.0,
  "additionalInsights": ["insight1", "insight2"]
}`;

        try {
            const result = await this.geminiAI.model.generateContent(prompt);
            const response = result.response.text();
            
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
        } catch (error) {
            console.error('Error getting AI anomaly interpretation:', error);
        }

        return this.getFallbackAIInterpretation(anomalies);
    }

    async generateAnomalyResponse(anomalies, aiInterpretation) {
        const responses = {
            immediate: [],
            shortTerm: [],
            longTerm: [],
            monitoring: []
        };

        // Generate responses based on severity
        anomalies.forEach(anomaly => {
            const response = this.generateAnomalySpecificResponse(anomaly);
            
            if (anomaly.severity === 'critical') {
                responses.immediate.push(response);
            } else if (anomaly.severity === 'high') {
                responses.immediate.push(response);
            } else if (anomaly.severity === 'medium') {
                responses.shortTerm.push(response);
            } else {
                responses.longTerm.push(response);
            }
        });

        // Add AI-recommended actions
        if (aiInterpretation && aiInterpretation.recommendedActions) {
            aiInterpretation.recommendedActions.forEach(action => {
                if (action.timeframe === 'immediate') {
                    responses.immediate.push(action);
                } else if (action.timeframe === 'hours') {
                    responses.shortTerm.push(action);
                } else {
                    responses.longTerm.push(action);
                }
            });
        }

        // Add monitoring recommendations
        if (aiInterpretation && aiInterpretation.monitoringRecommendations) {
            responses.monitoring = aiInterpretation.monitoringRecommendations.map(metric => ({
                metric,
                frequency: 'continuous',
                alertThreshold: 'dynamic'
            }));
        }

        return responses;
    }

    createMonitoringAlerts(anomalies) {
        const alerts = [];

        anomalies.forEach(anomaly => {
            if (anomaly.severity === 'critical' || anomaly.severity === 'high') {
                alerts.push({
                    type: 'immediate_alert',
                    anomaly: anomaly.type,
                    severity: anomaly.severity,
                    message: `${anomaly.description} - Immediate attention required`,
                    channels: ['email', 'sms', 'slack'],
                    recipients: this.getAlertRecipients(anomaly.severity),
                    escalationTime: this.severityLevels[anomaly.severity].response_time
                });
            }
        });

        return alerts;
    }

    // Utility methods
    calculateAnomalyScore(anomaly) {
        let score = Math.abs(anomaly.deviation);
        
        // Apply category-specific multipliers
        const categoryMultipliers = {
            usage: 1.0,
            engagement: 1.2,
            business: 1.5,
            system: 1.3
        };
        
        score *= categoryMultipliers[anomaly.category] || 1.0;
        
        // Apply time-based urgency
        const timeSinceDetection = Date.now() - new Date(anomaly.timestamp).getTime();
        const urgencyMultiplier = Math.max(0.5, 1 - (timeSinceDetection / (60 * 60 * 1000))); // Decay over hours
        
        score *= urgencyMultiplier;
        
        return Math.min(1.0, score);
    }

    determineSeverity(score) {
        if (score >= this.severityLevels.critical.score) return 'critical';
        if (score >= this.severityLevels.high.score) return 'high';
        if (score >= this.severityLevels.medium.score) return 'medium';
        return 'low';
    }

    identifyPattern(anomaly) {
        // Map anomaly types to patterns
        const patternMap = {
            'usage_frequency_drop': 'sudden_usage_drop',
            'session_duration_drop': 'sudden_usage_drop',
            'feature_abandonment': 'sudden_usage_drop',
            'support_ticket_surge': 'support_ticket_surge',
            'negative_sentiment_spike': 'sentiment_deterioration',
            'payment_delay': 'payment_anomalies',
            'revenue_decline': 'payment_anomalies',
            'churn_risk_elevation': 'sentiment_deterioration'
        };
        
        return patternMap[anomaly.type] || 'unknown_pattern';
    }

    getImplications(anomaly) {
        const pattern = this.identifyPattern(anomaly);
        return this.anomalyPatterns[pattern]?.implications || ['requires_investigation'];
    }

    getInvestigationSteps(anomaly) {
        const pattern = this.identifyPattern(anomaly);
        return this.anomalyPatterns[pattern]?.investigation_steps || ['manual_investigation_required'];
    }

    calculateOverallRiskScore(anomalies) {
        if (anomalies.length === 0) return 0;
        
        const weightedScore = anomalies.reduce((sum, anomaly) => {
            const severityWeights = { critical: 1.0, high: 0.8, medium: 0.6, low: 0.4 };
            return sum + (anomaly.score * severityWeights[anomaly.severity]);
        }, 0);
        
        return Math.min(1.0, weightedScore / anomalies.length);
    }

    // Baseline calculation methods
    calculateUsageBaseline(historicalUsage) {
        if (!historicalUsage || historicalUsage.length === 0) {
            return { frequency: 1, averageDuration: 30, featureUsage: 0.5, consistency: 0.7 };
        }
        
        return {
            frequency: this.calculateAverage(historicalUsage.map(u => u.frequency)),
            averageDuration: this.calculateAverage(historicalUsage.map(u => u.averageDuration)),
            featureUsage: this.calculateAverage(historicalUsage.map(u => u.featureUsage)),
            consistency: this.calculateAverage(historicalUsage.map(u => u.consistency))
        };
    }

    calculateEngagementBaseline(historicalEngagement) {
        if (!historicalEngagement || historicalEngagement.length === 0) {
            return { contentInteraction: 0.5, supportTickets: 1, negativeSentiment: 0.3, responseRate: 0.7 };
        }
        
        return {
            contentInteraction: this.calculateAverage(historicalEngagement.map(e => e.contentInteraction)),
            supportTickets: this.calculateAverage(historicalEngagement.map(e => e.supportTickets)),
            negativeSentiment: this.calculateAverage(historicalEngagement.map(e => e.negativeSentiment)),
            responseRate: this.calculateAverage(historicalEngagement.map(e => e.responseRate))
        };
    }

    calculateBusinessBaseline(historicalBusiness) {
        if (!historicalBusiness || historicalBusiness.length === 0) {
            return { revenue: 1000, churnRisk: 0.3, paymentDelay: 0, recentDowngrades: 0 };
        }
        
        return {
            revenue: this.calculateAverage(historicalBusiness.map(b => b.revenue)),
            churnRisk: this.calculateAverage(historicalBusiness.map(b => b.churnRisk)),
            paymentDelay: this.calculateAverage(historicalBusiness.map(b => b.paymentDelay)),
            recentDowngrades: this.calculateAverage(historicalBusiness.map(b => b.recentDowngrades))
        };
    }

    calculateSystemBaseline(historicalSystem) {
        if (!historicalSystem || historicalSystem.length === 0) {
            return { errorRate: 0.01, responseTime: 200, availability: 0.99 };
        }
        
        return {
            errorRate: this.calculateAverage(historicalSystem.map(s => s.errorRate)),
            responseTime: this.calculateAverage(historicalSystem.map(s => s.responseTime)),
            availability: this.calculateAverage(historicalSystem.map(s => s.availability))
        };
    }

    calculateAverage(values) {
        if (!values || values.length === 0) return 0;
        return values.reduce((sum, val) => sum + (val || 0), 0) / values.length;
    }

    // Fallback methods
    getFallbackAnomalyDetection(customerId) {
        return {
            customerId,
            timestamp: new Date().toISOString(),
            anomaliesDetected: false,
            totalAnomalies: 0,
            highSeverityCount: 0,
            anomalies: [],
            responseRecommendations: { immediate: [], shortTerm: [], longTerm: [], monitoring: [] },
            overallRiskScore: 0.3,
            nextCheckTime: new Date(Date.now() + 60 * 60 * 1000).toISOString() // 1 hour
        };
    }

    getFallbackAIInterpretation(anomalies) {
        return {
            overallAssessment: 'Multiple anomalies detected requiring investigation',
            rootCauseAnalysis: ['insufficient_data_for_analysis'],
            riskLevel: anomalies.some(a => a.severity === 'critical') ? 'high' : 'medium',
            timeToImpact: 'hours',
            businessImpact: 'Potential impact on customer satisfaction and retention',
            customerImpact: 'May experience service degradation',
            recommendedActions: [{
                action: 'investigate_anomalies',
                priority: 'high',
                timeframe: 'hours',
                owner: 'customer_success'
            }],
            confidence: 0.6
        };
    }
}

module.exports = AnomalyDetectionEngine;
