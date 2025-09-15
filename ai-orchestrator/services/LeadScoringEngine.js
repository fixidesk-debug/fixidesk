const AdvancedGeminiAI = require('./AdvancedGeminiAI');
const SentimentAnalysisEngine = require('./SentimentAnalysisEngine');

class LeadScoringEngine {
    constructor(geminiApiKey) {
        this.geminiAI = new AdvancedGeminiAI(geminiApiKey);
        this.sentimentEngine = new SentimentAnalysisEngine(geminiApiKey);
        
        // Scoring weights for different factors
        this.scoringWeights = {
            demographic: {
                companySize: 0.20,
                industry: 0.15,
                revenue: 0.25,
                location: 0.10,
                jobTitle: 0.15,
                decisionMaker: 0.15
            },
            behavioral: {
                websiteEngagement: 0.25,
                contentInteraction: 0.20,
                emailEngagement: 0.15,
                socialActivity: 0.10,
                eventParticipation: 0.15,
                productInterest: 0.15
            },
            firmographic: {
                companyGrowth: 0.20,
                technology: 0.15,
                competitorUsage: 0.20,
                budgetAuthority: 0.25,
                timeframe: 0.20
            },
            engagement: {
                frequency: 0.25,
                recency: 0.30,
                depth: 0.20,
                quality: 0.25
            },
            intent: {
                searchBehavior: 0.25,
                contentConsumption: 0.20,
                pricingPageViews: 0.15,
                demoRequests: 0.25,
                competitorComparisons: 0.15
            }
        };

        // Industry scoring multipliers
        this.industryScoring = {
            'technology': 1.2,
            'healthcare': 1.1,
            'finance': 1.15,
            'education': 0.9,
            'retail': 1.0,
            'manufacturing': 1.05,
            'consulting': 1.1,
            'real-estate': 0.95,
            'non-profit': 0.7
        };

        // Company size scoring
        this.companySizeScoring = {
            'enterprise': 1.3,
            'large': 1.2,
            'medium': 1.1,
            'small': 1.0,
            'startup': 0.9,
            'individual': 0.6
        };

        // Job title authority levels
        this.jobTitleAuthority = {
            'ceo': 1.0,
            'cto': 0.95,
            'cfo': 0.9,
            'vp': 0.85,
            'director': 0.8,
            'manager': 0.7,
            'senior': 0.6,
            'analyst': 0.5,
            'coordinator': 0.4,
            'intern': 0.2
        };
    }

    async scoreLeadComprehensively(leadId, leadData) {
        try {
            // Extract and score different dimensions
            const demographicScore = this.scoreDemographics(leadData);
            const behavioralScore = await this.scoreBehavior(leadData);
            const firmographicScore = this.scoreFirmographics(leadData);
            const engagementScore = this.scoreEngagement(leadData);
            const intentScore = await this.scoreIntent(leadData);
            
            // Get AI-powered insights
            const aiInsights = await this.getAILeadInsights(leadId, leadData);
            
            // Calculate composite score
            const compositeScore = this.calculateCompositeScore({
                demographic: demographicScore,
                behavioral: behavioralScore,
                firmographic: firmographicScore,
                engagement: engagementScore,
                intent: intentScore
            });
            
            // Apply AI adjustments
            const finalScore = this.applyAIAdjustments(compositeScore, aiInsights);
            
            // Generate lead profile and recommendations
            const leadProfile = await this.generateLeadProfile(leadId, finalScore, leadData, aiInsights);
            
            // Calculate conversion probability and timeline
            const conversionAnalysis = await this.analyzeConversionProbability(leadId, finalScore, leadData);
            
            return {
                leadId,
                overallScore: finalScore.score,
                grade: this.calculateLeadGrade(finalScore.score),
                confidence: finalScore.confidence,
                scoreBreakdown: {
                    demographic: demographicScore,
                    behavioral: behavioralScore,
                    firmographic: firmographicScore,
                    engagement: engagementScore,
                    intent: intentScore
                },
                leadProfile,
                conversionAnalysis,
                aiInsights,
                recommendations: await this.generateActionRecommendations(leadId, finalScore, leadData),
                competitiveAnalysis: await this.analyzeCompetitivePosition(leadData),
                nurturingStrategy: await this.createNurturingStrategy(leadId, finalScore, leadData),
                riskFactors: this.identifyRiskFactors(leadData, aiInsights),
                opportunityFactors: this.identifyOpportunityFactors(leadData, aiInsights)
            };
        } catch (error) {
            console.error('Error in comprehensive lead scoring:', error);
            return this.getFallbackLeadScore(leadId, leadData);
        }
    }

    scoreDemographics(leadData) {
        let score = 0;
        const factors = {};
        
        // Company size scoring
        const companySize = leadData.companySize?.toLowerCase() || 'unknown';
        const sizeMultiplier = this.companySizeScoring[companySize] || 0.8;
        factors.companySize = sizeMultiplier * 100;
        score += factors.companySize * this.scoringWeights.demographic.companySize;
        
        // Industry scoring
        const industry = leadData.industry?.toLowerCase() || 'unknown';
        const industryMultiplier = this.industryScoring[industry] || 1.0;
        factors.industry = industryMultiplier * 100;
        score += factors.industry * this.scoringWeights.demographic.industry;
        
        // Revenue scoring
        const revenue = this.normalizeRevenue(leadData.annualRevenue);
        factors.revenue = revenue;
        score += revenue * this.scoringWeights.demographic.revenue;
        
        // Location scoring (based on target markets)
        const location = this.scoreLocation(leadData.location);
        factors.location = location;
        score += location * this.scoringWeights.demographic.location;
        
        // Job title authority
        const jobTitle = leadData.jobTitle?.toLowerCase() || '';
        const authority = this.calculateJobAuthority(jobTitle);
        factors.jobTitle = authority * 100;
        score += factors.jobTitle * this.scoringWeights.demographic.jobTitle;
        
        // Decision maker identification
        const decisionMaker = this.identifyDecisionMaker(leadData);
        factors.decisionMaker = decisionMaker;
        score += decisionMaker * this.scoringWeights.demographic.decisionMaker;
        
        return {
            score: Math.min(100, score),
            factors,
            confidence: this.calculateDemographicConfidence(leadData)
        };
    }

    async scoreBehavior(leadData) {
        let score = 0;
        const factors = {};
        
        // Website engagement
        const websiteEngagement = this.scoreWebsiteEngagement(leadData.websiteActivity || {});
        factors.websiteEngagement = websiteEngagement;
        score += websiteEngagement * this.scoringWeights.behavioral.websiteEngagement;
        
        // Content interaction
        const contentInteraction = this.scoreContentInteraction(leadData.contentInteractions || []);
        factors.contentInteraction = contentInteraction;
        score += contentInteraction * this.scoringWeights.behavioral.contentInteraction;
        
        // Email engagement
        const emailEngagement = this.scoreEmailEngagement(leadData.emailActivity || {});
        factors.emailEngagement = emailEngagement;
        score += emailEngagement * this.scoringWeights.behavioral.emailEngagement;
        
        // Social activity
        const socialActivity = await this.scoreSocialActivity(leadData.socialProfiles || {});
        factors.socialActivity = socialActivity;
        score += socialActivity * this.scoringWeights.behavioral.socialActivity;
        
        // Event participation
        const eventParticipation = this.scoreEventParticipation(leadData.events || []);
        factors.eventParticipation = eventParticipation;
        score += eventParticipation * this.scoringWeights.behavioral.eventParticipation;
        
        // Product interest signals
        const productInterest = this.scoreProductInterest(leadData.productInteractions || {});
        factors.productInterest = productInterest;
        score += productInterest * this.scoringWeights.behavioral.productInterest;
        
        return {
            score: Math.min(100, score),
            factors,
            confidence: this.calculateBehavioralConfidence(leadData)
        };
    }

    scoreFirmographics(leadData) {
        let score = 0;
        const factors = {};
        
        // Company growth indicators
        const companyGrowth = this.scoreCompanyGrowth(leadData);
        factors.companyGrowth = companyGrowth;
        score += companyGrowth * this.scoringWeights.firmographic.companyGrowth;
        
        // Technology stack compatibility
        const technology = this.scoreTechnologyStack(leadData.technologyStack || []);
        factors.technology = technology;
        score += technology * this.scoringWeights.firmographic.technology;
        
        // Current competitor usage
        const competitorUsage = this.scoreCompetitorUsage(leadData.currentSolutions || []);
        factors.competitorUsage = competitorUsage;
        score += competitorUsage * this.scoringWeights.firmographic.competitorUsage;
        
        // Budget authority and availability
        const budgetAuthority = this.scoreBudgetAuthority(leadData);
        factors.budgetAuthority = budgetAuthority;
        score += budgetAuthority * this.scoringWeights.firmographic.budgetAuthority;
        
        // Purchase timeframe
        const timeframe = this.scorePurchaseTimeframe(leadData.purchaseTimeframe);
        factors.timeframe = timeframe;
        score += timeframe * this.scoringWeights.firmographic.timeframe;
        
        return {
            score: Math.min(100, score),
            factors,
            confidence: this.calculateFirmographicConfidence(leadData)
        };
    }

    scoreEngagement(leadData) {
        let score = 0;
        const factors = {};
        
        const interactions = leadData.interactions || [];
        
        // Engagement frequency
        const frequency = this.calculateEngagementFrequency(interactions);
        factors.frequency = frequency;
        score += frequency * this.scoringWeights.engagement.frequency;
        
        // Engagement recency
        const recency = this.calculateEngagementRecency(interactions);
        factors.recency = recency;
        score += recency * this.scoringWeights.engagement.recency;
        
        // Engagement depth
        const depth = this.calculateEngagementDepth(interactions);
        factors.depth = depth;
        score += depth * this.scoringWeights.engagement.depth;
        
        // Engagement quality
        const quality = this.calculateEngagementQuality(interactions);
        factors.quality = quality;
        score += quality * this.scoringWeights.engagement.quality;
        
        return {
            score: Math.min(100, score),
            factors,
            confidence: this.calculateEngagementConfidence(interactions)
        };
    }

    async scoreIntent(leadData) {
        let score = 0;
        const factors = {};
        
        // Search behavior analysis
        const searchBehavior = await this.analyzeSearchBehavior(leadData.searchHistory || []);
        factors.searchBehavior = searchBehavior;
        score += searchBehavior * this.scoringWeights.intent.searchBehavior;
        
        // Content consumption patterns
        const contentConsumption = this.analyzeContentConsumption(leadData.contentHistory || []);
        factors.contentConsumption = contentConsumption;
        score += contentConsumption * this.scoringWeights.intent.contentConsumption;
        
        // Pricing page interactions
        const pricingPageViews = this.scorePricingPageViews(leadData.pricingInteractions || {});
        factors.pricingPageViews = pricingPageViews;
        score += pricingPageViews * this.scoringWeights.intent.pricingPageViews;
        
        // Demo requests and trial signups
        const demoRequests = this.scoreDemoRequests(leadData.demoActivity || {});
        factors.demoRequests = demoRequests;
        score += demoRequests * this.scoringWeights.intent.demoRequests;
        
        // Competitor comparison behavior
        const competitorComparisons = this.scoreCompetitorComparisons(leadData.competitorResearch || []);
        factors.competitorComparisons = competitorComparisons;
        score += competitorComparisons * this.scoringWeights.intent.competitorComparisons;
        
        return {
            score: Math.min(100, score),
            factors,
            confidence: this.calculateIntentConfidence(leadData)
        };
    }

    async getAILeadInsights(leadId, leadData) {
        const prompt = `Analyze this lead for advanced insights and scoring adjustments:

LEAD PROFILE:
- Company: ${leadData.company || 'Unknown'}
- Industry: ${leadData.industry || 'Unknown'}
- Size: ${leadData.companySize || 'Unknown'}
- Revenue: ${leadData.annualRevenue || 'Unknown'}
- Contact: ${leadData.jobTitle || 'Unknown'} at ${leadData.company || 'Unknown'}

ENGAGEMENT DATA:
- Website visits: ${leadData.websiteActivity?.visits || 0}
- Content downloads: ${leadData.contentInteractions?.length || 0}
- Email opens: ${leadData.emailActivity?.opens || 0}
- Demo requests: ${leadData.demoActivity?.requests || 0}

BEHAVIORAL SIGNALS:
- Recent interactions: ${leadData.interactions?.slice(-3).map(i => i.type).join(', ') || 'None'}
- Technology stack: ${leadData.technologyStack?.join(', ') || 'Unknown'}
- Current solutions: ${leadData.currentSolutions?.join(', ') || 'Unknown'}
- Purchase timeframe: ${leadData.purchaseTimeframe || 'Unknown'}

COMMUNICATION HISTORY:
${leadData.communications?.slice(-3).map(c => `- ${c.type}: ${c.summary}`).join('\n') || 'No communications'}

Provide comprehensive AI analysis:

Return JSON:
{
  "qualityScore": 0,
  "conversionProbability": 0.0,
  "timeToConversion": "estimate",
  "keyStrengths": ["strength1", "strength2"],
  "concerns": ["concern1", "concern2"],
  "competitiveThreats": ["threat1"],
  "urgencyIndicators": ["indicator1"],
  "personalityProfile": "profile_description",
  "decisionMakingStyle": "style_description",
  "preferredCommunication": "channel_preference",
  "budgetLikelihood": 0.0,
  "authorityLevel": 0.0,
  "needIntensity": 0.0,
  "timingAlignment": 0.0,
  "scoreAdjustment": 0,
  "confidence": 0.0,
  "nextBestActions": ["action1", "action2"],
  "riskMitigation": ["strategy1"],
  "opportunityAmplification": ["opportunity1"]
}`;

        try {
            const result = await this.geminiAI.model.generateContent(prompt);
            const response = result.response.text();
            
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
        } catch (error) {
            console.error('Error getting AI lead insights:', error);
        }

        return this.getFallbackAIInsights();
    }

    calculateCompositeScore(scores) {
        // Weight the different scoring dimensions
        const dimensionWeights = {
            demographic: 0.20,
            behavioral: 0.25,
            firmographic: 0.20,
            engagement: 0.20,
            intent: 0.15
        };
        
        let compositeScore = 0;
        let totalWeight = 0;
        
        Object.entries(dimensionWeights).forEach(([dimension, weight]) => {
            if (scores[dimension] && scores[dimension].score !== undefined) {
                compositeScore += scores[dimension].score * weight;
                totalWeight += weight;
            }
        });
        
        // Normalize if not all dimensions are available
        if (totalWeight > 0) {
            compositeScore = compositeScore / totalWeight;
        }
        
        return {
            score: Math.min(100, Math.max(0, compositeScore)),
            confidence: this.calculateOverallConfidence(scores)
        };
    }

    applyAIAdjustments(compositeScore, aiInsights) {
        let adjustedScore = compositeScore.score;
        
        // Apply AI score adjustment
        if (aiInsights.scoreAdjustment) {
            adjustedScore += aiInsights.scoreAdjustment;
        }
        
        // Apply quality multiplier
        if (aiInsights.qualityScore) {
            adjustedScore *= (aiInsights.qualityScore / 100);
        }
        
        // Apply urgency boost
        if (aiInsights.urgencyIndicators && aiInsights.urgencyIndicators.length > 0) {
            adjustedScore += Math.min(10, aiInsights.urgencyIndicators.length * 3);
        }
        
        // Apply concern penalty
        if (aiInsights.concerns && aiInsights.concerns.length > 0) {
            adjustedScore -= Math.min(15, aiInsights.concerns.length * 5);
        }
        
        return {
            score: Math.min(100, Math.max(0, adjustedScore)),
            confidence: Math.max(compositeScore.confidence, aiInsights.confidence || 0.5)
        };
    }

    // Utility scoring methods
    normalizeRevenue(revenue) {
        if (!revenue || revenue === 'unknown') return 30;
        
        const revenueNum = typeof revenue === 'string' ? 
            parseInt(revenue.replace(/[^0-9]/g, '')) : revenue;
        
        if (revenueNum >= 100000000) return 100; // $100M+
        if (revenueNum >= 50000000) return 90;   // $50M+
        if (revenueNum >= 10000000) return 80;   // $10M+
        if (revenueNum >= 5000000) return 70;    // $5M+
        if (revenueNum >= 1000000) return 60;    // $1M+
        if (revenueNum >= 500000) return 50;     // $500K+
        if (revenueNum >= 100000) return 40;     // $100K+
        return 30;
    }

    scoreLocation(location) {
        if (!location) return 50;
        
        // Target market scoring (customize based on business)
        const targetMarkets = {
            'united states': 100,
            'canada': 90,
            'united kingdom': 85,
            'australia': 80,
            'germany': 75,
            'france': 70,
            'japan': 65
        };
        
        const locationLower = location.toLowerCase();
        for (const [market, score] of Object.entries(targetMarkets)) {
            if (locationLower.includes(market)) {
                return score;
            }
        }
        
        return 50; // Default for other locations
    }

    calculateJobAuthority(jobTitle) {
        const titleLower = jobTitle.toLowerCase();
        
        for (const [title, authority] of Object.entries(this.jobTitleAuthority)) {
            if (titleLower.includes(title)) {
                return authority;
            }
        }
        
        // Check for other authority indicators
        if (titleLower.includes('head') || titleLower.includes('lead')) return 0.75;
        if (titleLower.includes('principal') || titleLower.includes('senior')) return 0.65;
        if (titleLower.includes('specialist') || titleLower.includes('expert')) return 0.55;
        
        return 0.5; // Default authority level
    }

    identifyDecisionMaker(leadData) {
        const jobTitle = (leadData.jobTitle || '').toLowerCase();
        const authority = this.calculateJobAuthority(jobTitle);
        
        // Additional decision maker indicators
        let decisionMakerScore = authority * 100;
        
        if (leadData.budgetAuthority === 'yes' || leadData.budgetAuthority === true) {
            decisionMakerScore += 20;
        }
        
        if (leadData.decisionMaker === 'yes' || leadData.decisionMaker === true) {
            decisionMakerScore += 30;
        }
        
        if (leadData.influencer === 'yes' || leadData.influencer === true) {
            decisionMakerScore += 10;
        }
        
        return Math.min(100, decisionMakerScore);
    }

    calculateLeadGrade(score) {
        if (score >= 90) return 'A+';
        if (score >= 85) return 'A';
        if (score >= 80) return 'A-';
        if (score >= 75) return 'B+';
        if (score >= 70) return 'B';
        if (score >= 65) return 'B-';
        if (score >= 60) return 'C+';
        if (score >= 55) return 'C';
        if (score >= 50) return 'C-';
        if (score >= 40) return 'D';
        return 'F';
    }

    // Fallback methods
    getFallbackLeadScore(leadId, leadData) {
        return {
            leadId,
            overallScore: 50,
            grade: 'C',
            confidence: 0.3,
            scoreBreakdown: {
                demographic: { score: 50, factors: {}, confidence: 0.3 },
                behavioral: { score: 50, factors: {}, confidence: 0.3 },
                firmographic: { score: 50, factors: {}, confidence: 0.3 },
                engagement: { score: 50, factors: {}, confidence: 0.3 },
                intent: { score: 50, factors: {}, confidence: 0.3 }
            },
            recommendations: [],
            riskFactors: ['insufficient_data'],
            opportunityFactors: []
        };
    }

    getFallbackAIInsights() {
        return {
            qualityScore: 50,
            conversionProbability: 0.3,
            timeToConversion: '60-90 days',
            keyStrengths: [],
            concerns: ['insufficient_data'],
            competitiveThreats: [],
            urgencyIndicators: [],
            personalityProfile: 'unknown',
            decisionMakingStyle: 'unknown',
            preferredCommunication: 'email',
            budgetLikelihood: 0.5,
            authorityLevel: 0.5,
            needIntensity: 0.5,
            timingAlignment: 0.5,
            scoreAdjustment: 0,
            confidence: 0.3,
            nextBestActions: ['gather_more_information'],
            riskMitigation: [],
            opportunityAmplification: []
        };
    }
}

module.exports = LeadScoringEngine;
