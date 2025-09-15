const { GoogleGenerativeAI } = require('@google/generative-ai');
const ConfigManager = require('../config/config');

class AdvancedGeminiAI {
    constructor(apiKey = null) {
        // Use provided API key or get from secure config
        if (apiKey) {
            this.apiKey = apiKey;
        } else {
            const configManager = new ConfigManager();
            this.apiKey = configManager.getGeminiApiKey();
        }
        
        if (!this.apiKey) {
            throw new Error('Gemini API key not found. Please configure your API key.');
        }
        
        this.genAI = new GoogleGenerativeAI(this.apiKey);
        this.model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
        this.conversationHistory = new Map();
        this.customerProfiles = new Map();
        this.predictionCache = new Map();
    }

    async makeIntelligentDecision(context) {
        const { customerId, interaction, customerProfile, historicalData } = context;
        
        try {
            // Build comprehensive prompt with customer context
            const prompt = this.buildDecisionPrompt(interaction, customerProfile, historicalData);
            
            const result = await this.model.generateContent(prompt);
            const response = result.response.text();
            
            // Parse AI response into structured decision
            const decision = this.parseAIDecision(response);
            
            // Apply confidence scoring based on data quality
            decision.confidence = this.calculateConfidenceScore(decision, customerProfile, historicalData);
            
            // Add predictive insights
            decision.predictions = await this.generatePredictions(customerId, customerProfile, decision);
            
            return decision;
        } catch (error) {
            console.error('Gemini AI decision error:', error);
            return this.getFallbackDecision(context);
        }
    }

    buildDecisionPrompt(interaction, customerProfile, historicalData) {
        const customerValue = customerProfile?.totalValue || 0;
        const satisfactionScore = customerProfile?.satisfactionScore || 3;
        const interactionHistory = historicalData?.interactions?.slice(-10) || [];
        const purchaseHistory = historicalData?.purchases || [];
        const supportTickets = historicalData?.tickets || [];

        return `You are an advanced AI customer success orchestrator with deep learning capabilities. Analyze this customer interaction and make intelligent decisions.

CUSTOMER PROFILE:
- Customer ID: ${customerProfile?.id || 'unknown'}
- Name: ${customerProfile?.name || 'Customer'}
- Tier: ${customerProfile?.tier || 'standard'}
- Total Value: $${customerValue.toLocaleString()}
- Satisfaction Score: ${satisfactionScore}/5
- Account Age: ${customerProfile?.accountAge || 'unknown'} days
- Last Purchase: ${customerProfile?.lastPurchase || 'never'}
- Support Tickets: ${supportTickets.length} total, ${supportTickets.filter(t => t.status === 'open').length} open

CURRENT INTERACTION:
- Channel: ${interaction.channel}
- Message: "${interaction.content}"
- Sentiment: ${interaction.sentiment || 'neutral'}
- Urgency Indicators: ${interaction.urgencyKeywords || 'none'}
- Time of Day: ${new Date().getHours()}:${new Date().getMinutes()}

RECENT INTERACTION HISTORY (last 10):
${interactionHistory.map(h => `- ${h.timestamp}: ${h.channel} - ${h.content.substring(0, 100)}...`).join('\n')}

PURCHASE HISTORY:
${purchaseHistory.slice(-5).map(p => `- ${p.date}: $${p.amount} - ${p.product}`).join('\n')}

RECENT SUPPORT TICKETS:
${supportTickets.slice(-3).map(t => `- ${t.created}: ${t.subject} (${t.status})`).join('\n')}

ANALYSIS REQUIREMENTS:
1. Intent Classification (support, sales, complaint, compliment, cancellation, billing, technical, general)
2. Urgency Assessment (low: 0-0.3, medium: 0.4-0.7, high: 0.8-1.0)
3. Complexity Analysis (simple: 0-0.3, moderate: 0.4-0.7, complex: 0.8-1.0)
4. Churn Risk Assessment (low: 0-0.3, medium: 0.4-0.7, high: 0.8-1.0)
5. Upsell Opportunity (none: 0-0.3, potential: 0.4-0.7, high: 0.8-1.0)
6. Customer Lifetime Value Prediction (next 12 months)
7. Next Best Action Recommendation
8. Escalation Necessity (yes/no with reasoning)

DECISION FRAMEWORK:
- Prioritize high-value customers (>$10k total value)
- Escalate immediately if churn risk > 0.7
- Auto-resolve if confidence > 0.8 and complexity < 0.5
- Consider customer satisfaction history in response tone
- Factor in time-sensitive issues (billing, technical outages)
- Identify cross-sell/upsell opportunities based on usage patterns

Return your analysis in this exact JSON format:
{
  "intent": "primary_intent_category",
  "urgency": 0.0,
  "complexity": 0.0,
  "churnRisk": 0.0,
  "upsellOpportunity": 0.0,
  "predictedCLV": 0,
  "nextBestAction": "specific_action_recommendation",
  "shouldEscalate": false,
  "escalationReason": "reason_if_escalating",
  "recommendedResponse": "personalized_response_message",
  "actions": [
    {
      "type": "action_type",
      "priority": "high|medium|low",
      "data": {"key": "value"},
      "reasoning": "why_this_action"
    }
  ],
  "predictions": {
    "nextInteractionChannel": "predicted_channel",
    "nextInteractionTime": "hours_from_now",
    "issueResolutionProbability": 0.0,
    "customerSatisfactionImpact": 0.0
  },
  "reasoning": [
    "detailed_reasoning_point_1",
    "detailed_reasoning_point_2"
  ]
}`;
    }

    parseAIDecision(response) {
        try {
            // Extract JSON from response
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
        } catch (error) {
            console.error('Error parsing AI decision:', error);
        }
        
        // Fallback parsing
        return {
            intent: 'general',
            urgency: 0.5,
            complexity: 0.5,
            churnRisk: 0.3,
            upsellOpportunity: 0.2,
            predictedCLV: 1000,
            nextBestAction: 'provide_support',
            shouldEscalate: false,
            recommendedResponse: 'Thank you for contacting us. How can I help you today?',
            actions: [],
            predictions: {},
            reasoning: ['Fallback decision due to parsing error']
        };
    }

    calculateConfidenceScore(decision, customerProfile, historicalData) {
        let confidence = 0.5; // Base confidence
        
        // Increase confidence based on data quality
        if (customerProfile?.totalInteractions > 10) confidence += 0.1;
        if (historicalData?.interactions?.length > 5) confidence += 0.1;
        if (customerProfile?.satisfactionScore) confidence += 0.1;
        if (decision.reasoning?.length > 2) confidence += 0.1;
        
        // Decrease confidence for complex scenarios
        if (decision.complexity > 0.7) confidence -= 0.2;
        if (decision.churnRisk > 0.6) confidence -= 0.1;
        
        return Math.max(0.1, Math.min(1.0, confidence));
    }

    async generatePredictions(customerId, customerProfile, decision) {
        try {
            const predictionPrompt = `Based on this customer analysis, predict future behavior:

Customer Profile: ${JSON.stringify(customerProfile)}
Current Decision: ${JSON.stringify(decision)}

Predict:
1. Probability of issue resolution without escalation (0-1)
2. Expected customer satisfaction impact (-1 to 1)
3. Likelihood of future purchase in next 30 days (0-1)
4. Probability of churn in next 90 days (0-1)
5. Optimal follow-up timing (hours from now)

Return JSON format:
{
  "resolutionProbability": 0.0,
  "satisfactionImpact": 0.0,
  "purchaseProbability": 0.0,
  "churnProbability": 0.0,
  "optimalFollowUp": 24
}`;

            const result = await this.model.generateContent(predictionPrompt);
            const response = result.response.text();
            
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
        } catch (error) {
            console.error('Error generating predictions:', error);
        }
        
        return {
            resolutionProbability: 0.7,
            satisfactionImpact: 0.1,
            purchaseProbability: 0.3,
            churnProbability: 0.2,
            optimalFollowUp: 24
        };
    }

    async analyzeChurnRisk(customerId, customerData) {
        const churnFactors = {
            decreasedUsage: this.calculateUsageDecline(customerData.usage),
            supportTicketSpike: this.calculateTicketSpike(customerData.tickets),
            paymentIssues: this.checkPaymentIssues(customerData.billing),
            competitorMentions: this.detectCompetitorMentions(customerData.interactions),
            satisfactionDrop: this.calculateSatisfactionTrend(customerData.satisfaction),
            engagementDecline: this.calculateEngagementDecline(customerData.engagement)
        };

        const prompt = `Analyze churn risk for this customer:

CHURN RISK FACTORS:
- Usage Decline: ${churnFactors.decreasedUsage}% decrease
- Support Ticket Spike: ${churnFactors.supportTicketSpike} recent tickets
- Payment Issues: ${churnFactors.paymentIssues ? 'Yes' : 'No'}
- Competitor Mentions: ${churnFactors.competitorMentions} mentions
- Satisfaction Drop: ${churnFactors.satisfactionDrop} point decline
- Engagement Decline: ${churnFactors.engagementDecline}% decrease

CUSTOMER PROFILE:
- Account Age: ${customerData.accountAge} days
- Total Value: $${customerData.totalValue}
- Contract Type: ${customerData.contractType}
- Last Login: ${customerData.lastLogin}

Calculate overall churn risk (0-1) and recommend intervention strategy.

Return JSON:
{
  "churnRisk": 0.0,
  "riskLevel": "low|medium|high|critical",
  "primaryRiskFactors": ["factor1", "factor2"],
  "interventionStrategy": "recommended_strategy",
  "urgency": "immediate|within_24h|within_week|monitor",
  "preventionActions": [
    {
      "action": "specific_action",
      "priority": "high|medium|low",
      "timeline": "immediate|short_term|long_term"
    }
  ]
}`;

        try {
            const result = await this.model.generateContent(prompt);
            const response = result.response.text();
            
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
        } catch (error) {
            console.error('Error analyzing churn risk:', error);
        }

        return {
            churnRisk: 0.3,
            riskLevel: 'medium',
            primaryRiskFactors: ['engagement_decline'],
            interventionStrategy: 'proactive_outreach',
            urgency: 'within_week',
            preventionActions: []
        };
    }

    async predictCustomerLifetimeValue(customerId, customerData) {
        const prompt = `Predict Customer Lifetime Value (CLV) for this customer:

CUSTOMER DATA:
- Monthly Spend: $${customerData.monthlySpend}
- Account Age: ${customerData.accountAge} months
- Usage Trend: ${customerData.usageTrend}
- Product Adoption: ${customerData.productAdoption}%
- Support Interaction Frequency: ${customerData.supportFrequency}
- Satisfaction Score: ${customerData.satisfactionScore}/5
- Contract Type: ${customerData.contractType}
- Industry: ${customerData.industry}
- Company Size: ${customerData.companySize}

HISTORICAL PATTERNS:
- Purchase Frequency: ${customerData.purchaseFrequency}
- Upsell History: ${customerData.upsellHistory}
- Referral Activity: ${customerData.referrals}
- Feature Usage: ${JSON.stringify(customerData.featureUsage)}

Calculate 12-month and 36-month CLV predictions with confidence intervals.

Return JSON:
{
  "clv12Month": 0,
  "clv36Month": 0,
  "confidence": 0.0,
  "growthPotential": "low|medium|high",
  "keyDrivers": ["driver1", "driver2"],
  "riskFactors": ["risk1", "risk2"],
  "recommendations": [
    {
      "action": "specific_recommendation",
      "impact": "expected_clv_increase",
      "effort": "low|medium|high"
    }
  ]
}`;

        try {
            const result = await this.model.generateContent(prompt);
            const response = result.response.text();
            
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
        } catch (error) {
            console.error('Error predicting CLV:', error);
        }

        return {
            clv12Month: customerData.monthlySpend * 12 * 0.8,
            clv36Month: customerData.monthlySpend * 36 * 0.6,
            confidence: 0.7,
            growthPotential: 'medium',
            keyDrivers: ['usage_consistency'],
            riskFactors: ['market_competition'],
            recommendations: []
        };
    }

    async generateNextBestAction(customerId, customerProfile, context) {
        const prompt = `Determine the next best action for this customer:

CUSTOMER CONTEXT:
- Current Stage: ${context.customerStage}
- Recent Activity: ${context.recentActivity}
- Goals: ${context.customerGoals}
- Pain Points: ${context.painPoints}
- Preferred Communication: ${context.preferredChannel}

BUSINESS CONTEXT:
- Available Products: ${context.availableProducts}
- Current Promotions: ${context.promotions}
- Seasonal Factors: ${context.seasonalFactors}
- Competitive Landscape: ${context.competition}

OPTIMIZATION GOALS:
- Increase engagement
- Reduce churn risk
- Maximize CLV
- Improve satisfaction
- Drive product adoption

Recommend the single most impactful next action with timing and personalization.

Return JSON:
{
  "action": "specific_action_name",
  "channel": "email|phone|chat|in_app",
  "timing": "immediate|within_hours|within_days|within_weeks",
  "personalization": {
    "message": "personalized_message",
    "offer": "specific_offer_if_applicable",
    "tone": "professional|friendly|urgent|consultative"
  },
  "expectedOutcome": "predicted_result",
  "successMetrics": ["metric1", "metric2"],
  "alternativeActions": [
    {
      "action": "backup_action",
      "conditions": "when_to_use"
    }
  ]
}`;

        try {
            const result = await this.model.generateContent(prompt);
            const response = result.response.text();
            
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
        } catch (error) {
            console.error('Error generating next best action:', error);
        }

        return {
            action: 'send_check_in_email',
            channel: 'email',
            timing: 'within_days',
            personalization: {
                message: 'How are things going with your account?',
                tone: 'friendly'
            },
            expectedOutcome: 'increased_engagement',
            successMetrics: ['email_open_rate', 'response_rate'],
            alternativeActions: []
        };
    }

    async analyzeSentimentAndEmotion(text, context = {}) {
        const prompt = `Analyze the sentiment and emotional state of this customer message:

MESSAGE: "${text}"

CONTEXT:
- Customer History: ${context.history || 'unknown'}
- Previous Sentiment: ${context.previousSentiment || 'neutral'}
- Issue Type: ${context.issueType || 'general'}

Provide detailed sentiment and emotion analysis including:
1. Overall sentiment (positive/negative/neutral with confidence)
2. Specific emotions detected
3. Emotional intensity (0-1)
4. Urgency indicators
5. Frustration level
6. Satisfaction indicators

Return JSON:
{
  "sentiment": "positive|negative|neutral",
  "sentimentScore": 0.0,
  "confidence": 0.0,
  "emotions": [
    {
      "emotion": "emotion_name",
      "intensity": 0.0
    }
  ],
  "urgency": 0.0,
  "frustrationLevel": 0.0,
  "satisfactionIndicators": ["indicator1"],
  "emotionalTriggers": ["trigger1"],
  "recommendedTone": "empathetic|professional|reassuring|solution_focused"
}`;

        try {
            const result = await this.model.generateContent(prompt);
            const response = result.response.text();
            
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
        } catch (error) {
            console.error('Error analyzing sentiment:', error);
        }

        return {
            sentiment: 'neutral',
            sentimentScore: 0.0,
            confidence: 0.5,
            emotions: [],
            urgency: 0.3,
            frustrationLevel: 0.2,
            satisfactionIndicators: [],
            emotionalTriggers: [],
            recommendedTone: 'professional'
        };
    }

    // Utility methods for churn analysis
    calculateUsageDecline(usageData) {
        if (!usageData || usageData.length < 2) return 0;
        const recent = usageData.slice(-30).reduce((a, b) => a + b, 0);
        const previous = usageData.slice(-60, -30).reduce((a, b) => a + b, 0);
        return previous > 0 ? ((previous - recent) / previous) * 100 : 0;
    }

    calculateTicketSpike(tickets) {
        if (!tickets) return 0;
        const recentTickets = tickets.filter(t => 
            new Date(t.created) > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
        );
        return recentTickets.length;
    }

    checkPaymentIssues(billingData) {
        if (!billingData) return false;
        return billingData.failedPayments > 0 || billingData.overdue > 0;
    }

    detectCompetitorMentions(interactions) {
        if (!interactions) return 0;
        const competitors = ['competitor1', 'competitor2', 'alternative', 'switch'];
        return interactions.filter(i => 
            competitors.some(comp => i.content.toLowerCase().includes(comp))
        ).length;
    }

    calculateSatisfactionTrend(satisfactionData) {
        if (!satisfactionData || satisfactionData.length < 2) return 0;
        const recent = satisfactionData.slice(-5).reduce((a, b) => a + b, 0) / 5;
        const previous = satisfactionData.slice(-10, -5).reduce((a, b) => a + b, 0) / 5;
        return previous - recent;
    }

    calculateEngagementDecline(engagementData) {
        if (!engagementData || engagementData.length < 2) return 0;
        const recent = engagementData.slice(-7).reduce((a, b) => a + b, 0);
        const previous = engagementData.slice(-14, -7).reduce((a, b) => a + b, 0);
        return previous > 0 ? ((previous - recent) / previous) * 100 : 0;
    }

    getFallbackDecision(context) {
        return {
            intent: 'general',
            urgency: 0.5,
            complexity: 0.5,
            churnRisk: 0.3,
            upsellOpportunity: 0.2,
            predictedCLV: 1000,
            nextBestAction: 'provide_support',
            shouldEscalate: false,
            recommendedResponse: 'Thank you for contacting us. I understand your concern and I\'m here to help.',
            actions: [{
                type: 'acknowledge_request',
                priority: 'high',
                data: {},
                reasoning: 'Fallback acknowledgment'
            }],
            predictions: {
                resolutionProbability: 0.7,
                satisfactionImpact: 0.1
            },
            reasoning: ['Fallback decision due to AI processing error'],
            confidence: 0.3
        };
    }

    // Cache management
    clearCache() {
        this.predictionCache.clear();
    }

    getCacheStats() {
        return {
            conversationHistory: this.conversationHistory.size,
            customerProfiles: this.customerProfiles.size,
            predictionCache: this.predictionCache.size
        };
    }
}

module.exports = AdvancedGeminiAI;
