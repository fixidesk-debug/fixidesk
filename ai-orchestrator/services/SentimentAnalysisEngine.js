const AdvancedGeminiAI = require('./AdvancedGeminiAI');

class SentimentAnalysisEngine {
    constructor(geminiApiKey) {
        this.geminiAI = new AdvancedGeminiAI(geminiApiKey);
        this.emotionPatterns = {
            anger: ['angry', 'furious', 'mad', 'irritated', 'frustrated', 'outraged', 'livid'],
            joy: ['happy', 'excited', 'thrilled', 'delighted', 'pleased', 'satisfied', 'ecstatic'],
            sadness: ['sad', 'disappointed', 'upset', 'depressed', 'down', 'unhappy', 'dejected'],
            fear: ['worried', 'anxious', 'scared', 'nervous', 'concerned', 'afraid', 'panicked'],
            surprise: ['surprised', 'shocked', 'amazed', 'astonished', 'stunned', 'bewildered'],
            disgust: ['disgusted', 'revolted', 'appalled', 'horrified', 'sickened'],
            trust: ['confident', 'trusting', 'secure', 'assured', 'comfortable'],
            anticipation: ['hopeful', 'eager', 'expectant', 'optimistic', 'looking forward']
        };
        
        this.urgencyKeywords = [
            'urgent', 'emergency', 'asap', 'immediately', 'critical', 'crisis',
            'help', 'stuck', 'broken', 'not working', 'failed', 'error',
            'deadline', 'time sensitive', 'rush', 'priority'
        ];
        
        this.escalationTriggers = [
            'manager', 'supervisor', 'complaint', 'legal', 'lawsuit',
            'cancel', 'refund', 'terrible', 'worst', 'horrible',
            'never again', 'switch', 'competitor', 'unacceptable'
        ];
        
        this.satisfactionIndicators = {
            positive: ['great', 'excellent', 'amazing', 'perfect', 'love', 'fantastic', 'wonderful'],
            negative: ['hate', 'terrible', 'awful', 'worst', 'horrible', 'useless', 'garbage']
        };
    }

    async analyzeSentimentAndEmotion(text, context = {}) {
        try {
            // Get AI-powered sentiment analysis
            const aiAnalysis = await this.getAISentimentAnalysis(text, context);
            
            // Perform rule-based emotion detection
            const ruleBasedEmotions = this.detectEmotionsRuleBased(text);
            
            // Analyze urgency and escalation needs
            const urgencyAnalysis = this.analyzeUrgency(text);
            const escalationAnalysis = this.analyzeEscalationNeeds(text);
            
            // Detect customer satisfaction indicators
            const satisfactionAnalysis = this.analyzeSatisfaction(text);
            
            // Combine AI and rule-based results
            const combinedAnalysis = this.combineAnalysisResults(
                aiAnalysis, 
                ruleBasedEmotions, 
                urgencyAnalysis, 
                escalationAnalysis,
                satisfactionAnalysis
            );
            
            // Generate response recommendations
            const responseRecommendations = await this.generateResponseRecommendations(combinedAnalysis, context);
            
            // Determine conversation flow
            const conversationFlow = this.determineConversationFlow(combinedAnalysis, context);
            
            return {
                ...combinedAnalysis,
                responseRecommendations,
                conversationFlow,
                metadata: {
                    analysisTimestamp: new Date().toISOString(),
                    textLength: text.length,
                    contextProvided: Object.keys(context).length > 0,
                    analysisVersion: '2.0'
                }
            };
        } catch (error) {
            console.error('Error in sentiment analysis:', error);
            return this.getFallbackSentimentAnalysis(text);
        }
    }

    async getAISentimentAnalysis(text, context) {
        const prompt = `Analyze the sentiment and emotions in this customer communication:

TEXT: "${text}"

CONTEXT:
- Customer Type: ${context.customerType || 'Unknown'}
- Previous Interactions: ${context.previousInteractions || 'None'}
- Current Issue: ${context.currentIssue || 'Unknown'}
- Customer Tier: ${context.customerTier || 'Standard'}
- Communication Channel: ${context.channel || 'Unknown'}

Provide comprehensive analysis including:
1. Overall sentiment (positive/negative/neutral) with confidence score
2. Specific emotions detected with intensity levels
3. Urgency assessment
4. Frustration level analysis
5. Customer satisfaction indicators
6. Escalation risk assessment
7. Recommended response tone and approach

Return JSON:
{
  "sentiment": "positive|negative|neutral",
  "sentimentScore": 0.0,
  "confidence": 0.0,
  "emotions": [
    {
      "emotion": "emotion_name",
      "intensity": 0.0,
      "confidence": 0.0
    }
  ],
  "urgency": 0.0,
  "frustrationLevel": 0.0,
  "satisfactionLevel": 0.0,
  "escalationRisk": 0.0,
  "keyPhrases": ["phrase1", "phrase2"],
  "emotionalTriggers": ["trigger1"],
  "recommendedTone": "professional|empathetic|enthusiastic|calm",
  "responseStrategy": "strategy_description",
  "priorityLevel": "low|medium|high|critical"
}`;

        try {
            const result = await this.geminiAI.model.generateContent(prompt);
            const response = result.response.text();
            
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
        } catch (error) {
            console.error('Error getting AI sentiment analysis:', error);
        }

        return this.getBasicSentimentAnalysis(text);
    }

    detectEmotionsRuleBased(text) {
        const textLower = text.toLowerCase();
        const detectedEmotions = [];
        
        Object.entries(this.emotionPatterns).forEach(([emotion, keywords]) => {
            const matches = keywords.filter(keyword => textLower.includes(keyword));
            if (matches.length > 0) {
                detectedEmotions.push({
                    emotion,
                    intensity: Math.min(1.0, matches.length * 0.3),
                    confidence: 0.7,
                    matchedKeywords: matches
                });
            }
        });
        
        return detectedEmotions;
    }

    analyzeUrgency(text) {
        const textLower = text.toLowerCase();
        let urgencyScore = 0;
        const urgencyIndicators = [];
        
        // Check for urgency keywords
        this.urgencyKeywords.forEach(keyword => {
            if (textLower.includes(keyword)) {
                urgencyScore += 0.2;
                urgencyIndicators.push(keyword);
            }
        });
        
        // Check for time-related urgency
        const timePatterns = [
            /\b(today|now|immediately|asap)\b/i,
            /\b(deadline|due|expires?)\b/i,
            /\b(urgent|emergency|critical)\b/i
        ];
        
        timePatterns.forEach(pattern => {
            if (pattern.test(text)) {
                urgencyScore += 0.3;
            }
        });
        
        // Check for punctuation indicating urgency
        const exclamationCount = (text.match(/!/g) || []).length;
        const capsWords = (text.match(/\b[A-Z]{2,}\b/g) || []).length;
        
        urgencyScore += Math.min(0.3, exclamationCount * 0.1);
        urgencyScore += Math.min(0.2, capsWords * 0.05);
        
        return {
            urgencyScore: Math.min(1.0, urgencyScore),
            urgencyIndicators,
            timeConstraints: this.extractTimeConstraints(text),
            priorityLevel: this.determinePriorityLevel(urgencyScore)
        };
    }

    analyzeEscalationNeeds(text) {
        const textLower = text.toLowerCase();
        let escalationScore = 0;
        const escalationTriggers = [];
        
        // Check for escalation keywords
        this.escalationTriggers.forEach(trigger => {
            if (textLower.includes(trigger)) {
                escalationScore += 0.25;
                escalationTriggers.push(trigger);
            }
        });
        
        // Check for threat indicators
        const threatPatterns = [
            /\b(sue|legal action|lawyer|attorney)\b/i,
            /\b(cancel|terminate|end|stop)\b/i,
            /\b(competitor|switch|alternative)\b/i,
            /\b(review|rating|feedback|complaint)\b/i
        ];
        
        threatPatterns.forEach(pattern => {
            if (pattern.test(text)) {
                escalationScore += 0.2;
            }
        });
        
        // Check for repeated issues
        const repetitionPatterns = [
            /\b(again|still|keep|continue|repeatedly)\b/i,
            /\b(multiple times|several times|many times)\b/i
        ];
        
        repetitionPatterns.forEach(pattern => {
            if (pattern.test(text)) {
                escalationScore += 0.15;
            }
        });
        
        return {
            escalationScore: Math.min(1.0, escalationScore),
            escalationTriggers,
            threatLevel: this.assessThreatLevel(escalationScore),
            recommendedAction: this.getEscalationRecommendation(escalationScore)
        };
    }

    analyzeSatisfaction(text) {
        const textLower = text.toLowerCase();
        let satisfactionScore = 0.5; // Neutral baseline
        const satisfactionIndicators = [];
        
        // Check positive indicators
        this.satisfactionIndicators.positive.forEach(indicator => {
            if (textLower.includes(indicator)) {
                satisfactionScore += 0.1;
                satisfactionIndicators.push({ type: 'positive', indicator });
            }
        });
        
        // Check negative indicators
        this.satisfactionIndicators.negative.forEach(indicator => {
            if (textLower.includes(indicator)) {
                satisfactionScore -= 0.15;
                satisfactionIndicators.push({ type: 'negative', indicator });
            }
        });
        
        // Check for gratitude expressions
        const gratitudePatterns = [
            /\b(thank you|thanks|appreciate|grateful)\b/i,
            /\b(great job|well done|excellent|perfect)\b/i
        ];
        
        gratitudePatterns.forEach(pattern => {
            if (pattern.test(text)) {
                satisfactionScore += 0.2;
            }
        });
        
        return {
            satisfactionScore: Math.max(0, Math.min(1.0, satisfactionScore)),
            satisfactionIndicators,
            satisfactionLevel: this.categorizeSatisfactionLevel(satisfactionScore),
            npsLikelihood: this.estimateNPSScore(satisfactionScore)
        };
    }

    combineAnalysisResults(aiAnalysis, ruleBasedEmotions, urgencyAnalysis, escalationAnalysis, satisfactionAnalysis) {
        // Combine AI and rule-based emotions
        const combinedEmotions = this.mergeEmotions(aiAnalysis.emotions || [], ruleBasedEmotions);
        
        // Calculate weighted scores
        const finalUrgency = (aiAnalysis.urgency * 0.7) + (urgencyAnalysis.urgencyScore * 0.3);
        const finalEscalationRisk = (aiAnalysis.escalationRisk * 0.6) + (escalationAnalysis.escalationScore * 0.4);
        const finalSatisfaction = (aiAnalysis.satisfactionLevel * 0.6) + (satisfactionAnalysis.satisfactionScore * 0.4);
        
        return {
            sentiment: aiAnalysis.sentiment,
            sentimentScore: aiAnalysis.sentimentScore,
            confidence: aiAnalysis.confidence,
            emotions: combinedEmotions,
            urgency: finalUrgency,
            frustrationLevel: aiAnalysis.frustrationLevel,
            satisfactionLevel: finalSatisfaction,
            escalationRisk: finalEscalationRisk,
            keyPhrases: aiAnalysis.keyPhrases || [],
            emotionalTriggers: aiAnalysis.emotionalTriggers || [],
            recommendedTone: aiAnalysis.recommendedTone,
            priorityLevel: this.determineFinalPriority(finalUrgency, finalEscalationRisk),
            detailedAnalysis: {
                urgencyAnalysis,
                escalationAnalysis,
                satisfactionAnalysis,
                ruleBasedEmotions
            }
        };
    }

    async generateResponseRecommendations(analysis, context) {
        const recommendations = {
            tone: analysis.recommendedTone || 'professional',
            approach: this.determineApproach(analysis),
            keyPoints: this.generateKeyResponsePoints(analysis),
            avoidanceList: this.generateAvoidanceList(analysis),
            personalization: this.generatePersonalizationTips(analysis, context),
            followUpStrategy: this.generateFollowUpStrategy(analysis),
            escalationPath: this.generateEscalationPath(analysis)
        };
        
        // Get AI-powered response suggestions
        if (analysis.escalationRisk > 0.7 || analysis.urgency > 0.8) {
            recommendations.aiSuggestions = await this.getAIResponseSuggestions(analysis, context);
        }
        
        return recommendations;
    }

    determineConversationFlow(analysis, context) {
        const flow = {
            nextStep: 'respond',
            timeframe: 'immediate',
            channelRecommendation: context.channel || 'current',
            handoffRequired: false,
            specialInstructions: []
        };
        
        // Determine if escalation is needed
        if (analysis.escalationRisk > 0.8) {
            flow.nextStep = 'escalate';
            flow.handoffRequired = true;
            flow.specialInstructions.push('Immediate supervisor involvement required');
        } else if (analysis.urgency > 0.9) {
            flow.timeframe = 'immediate';
            flow.specialInstructions.push('Priority response required');
        } else if (analysis.urgency > 0.7) {
            flow.timeframe = 'within_hour';
        } else if (analysis.sentiment === 'negative' && analysis.frustrationLevel > 0.6) {
            flow.timeframe = 'within_2_hours';
            flow.specialInstructions.push('Empathetic response required');
        }
        
        // Channel recommendations
        if (analysis.escalationRisk > 0.6 || analysis.urgency > 0.8) {
            flow.channelRecommendation = 'phone';
            flow.specialInstructions.push('Consider phone call for better resolution');
        }
        
        return flow;
    }

    // Utility Methods
    mergeEmotions(aiEmotions, ruleBasedEmotions) {
        const emotionMap = new Map();
        
        // Add AI emotions
        aiEmotions.forEach(emotion => {
            emotionMap.set(emotion.emotion, {
                ...emotion,
                source: 'ai'
            });
        });
        
        // Merge rule-based emotions
        ruleBasedEmotions.forEach(emotion => {
            if (emotionMap.has(emotion.emotion)) {
                const existing = emotionMap.get(emotion.emotion);
                emotionMap.set(emotion.emotion, {
                    emotion: emotion.emotion,
                    intensity: (existing.intensity + emotion.intensity) / 2,
                    confidence: Math.max(existing.confidence, emotion.confidence),
                    source: 'combined',
                    matchedKeywords: emotion.matchedKeywords
                });
            } else {
                emotionMap.set(emotion.emotion, {
                    ...emotion,
                    source: 'rules'
                });
            }
        });
        
        return Array.from(emotionMap.values());
    }

    extractTimeConstraints(text) {
        const timePatterns = [
            /\b(today|tonight|this morning|this afternoon|this evening)\b/i,
            /\b(tomorrow|next week|next month)\b/i,
            /\b(in \d+ (minutes?|hours?|days?))\b/i,
            /\b(by \d+[ap]m|by \d+:\d+)\b/i,
            /\b(deadline|due date|expires?)\b/i
        ];
        
        const constraints = [];
        timePatterns.forEach(pattern => {
            const matches = text.match(pattern);
            if (matches) {
                constraints.push(...matches);
            }
        });
        
        return constraints;
    }

    determinePriorityLevel(urgencyScore) {
        if (urgencyScore >= 0.8) return 'critical';
        if (urgencyScore >= 0.6) return 'high';
        if (urgencyScore >= 0.4) return 'medium';
        return 'low';
    }

    assessThreatLevel(escalationScore) {
        if (escalationScore >= 0.8) return 'severe';
        if (escalationScore >= 0.6) return 'high';
        if (escalationScore >= 0.4) return 'moderate';
        return 'low';
    }

    getEscalationRecommendation(escalationScore) {
        if (escalationScore >= 0.8) return 'immediate_manager_involvement';
        if (escalationScore >= 0.6) return 'senior_agent_review';
        if (escalationScore >= 0.4) return 'supervisor_notification';
        return 'standard_response';
    }

    categorizeSatisfactionLevel(score) {
        if (score >= 0.8) return 'highly_satisfied';
        if (score >= 0.6) return 'satisfied';
        if (score >= 0.4) return 'neutral';
        if (score >= 0.2) return 'dissatisfied';
        return 'highly_dissatisfied';
    }

    estimateNPSScore(satisfactionScore) {
        // Convert satisfaction score to NPS likelihood
        if (satisfactionScore >= 0.8) return 'promoter';
        if (satisfactionScore >= 0.6) return 'passive';
        return 'detractor';
    }

    determineFinalPriority(urgency, escalationRisk) {
        const combinedScore = (urgency * 0.6) + (escalationRisk * 0.4);
        
        if (combinedScore >= 0.8) return 'critical';
        if (combinedScore >= 0.6) return 'high';
        if (combinedScore >= 0.4) return 'medium';
        return 'low';
    }

    // Fallback Methods
    getBasicSentimentAnalysis(text) {
        const positiveWords = ['good', 'great', 'excellent', 'happy', 'satisfied', 'love', 'perfect'];
        const negativeWords = ['bad', 'terrible', 'awful', 'hate', 'angry', 'frustrated', 'horrible'];
        
        const textLower = text.toLowerCase();
        let positiveCount = 0;
        let negativeCount = 0;
        
        positiveWords.forEach(word => {
            if (textLower.includes(word)) positiveCount++;
        });
        
        negativeWords.forEach(word => {
            if (textLower.includes(word)) negativeCount++;
        });
        
        let sentiment = 'neutral';
        let sentimentScore = 0;
        
        if (positiveCount > negativeCount) {
            sentiment = 'positive';
            sentimentScore = Math.min(0.8, positiveCount * 0.2);
        } else if (negativeCount > positiveCount) {
            sentiment = 'negative';
            sentimentScore = -Math.min(0.8, negativeCount * 0.2);
        }
        
        return {
            sentiment,
            sentimentScore,
            confidence: 0.5,
            emotions: [],
            urgency: 0.3,
            frustrationLevel: negativeCount > 0 ? 0.5 : 0.2,
            satisfactionLevel: positiveCount > 0 ? 0.7 : 0.3,
            escalationRisk: negativeCount > 2 ? 0.6 : 0.2,
            keyPhrases: [],
            emotionalTriggers: [],
            recommendedTone: 'professional',
            priorityLevel: 'medium'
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
            satisfactionLevel: 0.5,
            escalationRisk: 0.2,
            keyPhrases: [],
            emotionalTriggers: [],
            recommendedTone: 'professional',
            priorityLevel: 'medium',
            responseRecommendations: {
                tone: 'professional',
                approach: 'standard',
                keyPoints: ['Acknowledge the message', 'Provide helpful response'],
                avoidanceList: [],
                personalization: {},
                followUpStrategy: 'standard',
                escalationPath: 'none'
            },
            conversationFlow: {
                nextStep: 'respond',
                timeframe: 'within_day',
                channelRecommendation: 'current',
                handoffRequired: false,
                specialInstructions: []
            }
        };
    }
}

module.exports = SentimentAnalysisEngine;
