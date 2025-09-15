const EventEmitter = require('events');
const axios = require('axios');

class IntelligentJourneyOrchestrator extends EventEmitter {
  constructor() {
    super();
    this.journeyStages = new Map();
    this.customerProfiles = new Map();
    this.activeJourneys = new Map();
    this.touchpoints = new Map();
    this.automationRules = new Map();
    
    this.services = {
      chatwoot: process.env.CHATWOOT_URL || 'http://localhost:3000',
      espocrm: process.env.ESPOCRM_URL || 'http://localhost:8083',
      mautic: process.env.MAUTIC_URL || 'http://localhost:8084'
    };

    this.initializeJourneyStages();
    this.initializeAutomationRules();
  }

  initializeJourneyStages() {
    // Define customer journey stages with AI-powered transitions
    this.journeyStages.set('visitor', {
      name: 'Anonymous Visitor',
      description: 'First-time website visitor',
      triggers: ['page_view', 'content_download'],
      nextStages: ['lead', 'subscriber'],
      automations: ['welcome_sequence', 'content_nurture'],
      aiScoring: {
        engagement: 0.1,
        intent: 0.2,
        fit: 0.0
      }
    });

    this.journeyStages.set('lead', {
      name: 'Marketing Qualified Lead',
      description: 'Identified prospect with contact information',
      triggers: ['form_submission', 'demo_request', 'pricing_inquiry'],
      nextStages: ['opportunity', 'nurture', 'disqualified'],
      automations: ['lead_scoring', 'sales_notification', 'follow_up_sequence'],
      aiScoring: {
        engagement: 0.4,
        intent: 0.5,
        fit: 0.3
      }
    });

    this.journeyStages.set('opportunity', {
      name: 'Sales Qualified Lead',
      description: 'High-intent prospect ready for sales engagement',
      triggers: ['demo_completed', 'proposal_requested', 'trial_started'],
      nextStages: ['customer', 'nurture', 'lost'],
      automations: ['sales_handoff', 'proposal_generation', 'trial_support'],
      aiScoring: {
        engagement: 0.7,
        intent: 0.8,
        fit: 0.6
      }
    });

    this.journeyStages.set('customer', {
      name: 'Active Customer',
      description: 'Paying customer using the product',
      triggers: ['purchase_completed', 'onboarding_started'],
      nextStages: ['advocate', 'at_risk', 'churned'],
      automations: ['onboarding_sequence', 'success_check_ins', 'upsell_campaigns'],
      aiScoring: {
        engagement: 0.9,
        intent: 0.9,
        fit: 0.8
      }
    });

    this.journeyStages.set('advocate', {
      name: 'Brand Advocate',
      description: 'Highly satisfied customer promoting the brand',
      triggers: ['referral_made', 'review_posted', 'case_study_participation'],
      nextStages: ['customer'],
      automations: ['referral_rewards', 'advocacy_programs', 'testimonial_requests'],
      aiScoring: {
        engagement: 1.0,
        intent: 1.0,
        fit: 1.0
      }
    });
  }

  initializeAutomationRules() {
    // AI-powered automation rules for journey progression
    this.automationRules.set('engagement_scoring', {
      name: 'Engagement-Based Progression',
      condition: (customer, event) => {
        const engagementScore = this.calculateEngagementScore(customer, event);
        return engagementScore > 0.6;
      },
      action: 'advance_stage',
      aiEnabled: true
    });

    this.automationRules.set('intent_detection', {
      name: 'Purchase Intent Detection',
      condition: (customer, event) => {
        const intentSignals = this.detectPurchaseIntent(customer, event);
        return intentSignals.score > 0.7;
      },
      action: 'sales_notification',
      aiEnabled: true
    });

    this.automationRules.set('churn_prevention', {
      name: 'Churn Risk Mitigation',
      condition: (customer, event) => {
        const churnRisk = this.calculateChurnRisk(customer, event);
        return churnRisk > 0.5;
      },
      action: 'retention_campaign',
      aiEnabled: true
    });
  }

  async orchestrateJourney(customerId, event) {
    try {
      // Get or create customer profile
      let customer = this.customerProfiles.get(customerId);
      if (!customer) {
        customer = await this.createCustomerProfile(customerId, event);
      }

      // Update customer profile with new event
      customer = await this.updateCustomerProfile(customer, event);

      // Determine current and next journey stage
      const currentStage = this.journeyStages.get(customer.currentStage);
      const nextStage = await this.determineNextStage(customer, event, currentStage);

      // Execute stage transition if needed
      if (nextStage && nextStage !== customer.currentStage) {
        await this.executeStageTransition(customer, currentStage, nextStage, event);
      }

      // Trigger automations for current stage
      await this.triggerStageAutomations(customer, currentStage, event);

      // Apply AI-powered automation rules
      await this.applyAutomationRules(customer, event);

      // Update journey tracking
      await this.updateJourneyTracking(customer, event);

      this.emit('journey_updated', {
        customerId,
        previousStage: customer.currentStage,
        currentStage: nextStage || customer.currentStage,
        event,
        timestamp: new Date()
      });

      return {
        customerId,
        currentStage: customer.currentStage,
        nextActions: customer.nextActions || [],
        aiInsights: customer.aiInsights || {}
      };
    } catch (error) {
      console.error('Journey orchestration error:', error);
      throw error;
    }
  }

  async createCustomerProfile(customerId, initialEvent) {
    const profile = {
      id: customerId,
      currentStage: 'visitor',
      stageHistory: [{
        stage: 'visitor',
        enteredAt: new Date(),
        trigger: initialEvent.type
      }],
      touchpoints: [initialEvent],
      scores: {
        engagement: 0.1,
        intent: 0.1,
        fit: 0.0,
        churnRisk: 0.0
      },
      attributes: {
        source: initialEvent.source || 'unknown',
        channel: initialEvent.channel || 'web',
        ...initialEvent.customerData
      },
      nextActions: [],
      aiInsights: {}
    };

    this.customerProfiles.set(customerId, profile);
    return profile;
  }

  async updateCustomerProfile(customer, event) {
    // Add new touchpoint
    customer.touchpoints.push({
      ...event,
      timestamp: new Date()
    });

    // Update AI scores
    customer.scores.engagement = this.calculateEngagementScore(customer, event);
    customer.scores.intent = this.calculateIntentScore(customer, event);
    customer.scores.fit = this.calculateFitScore(customer, event);
    customer.scores.churnRisk = this.calculateChurnRisk(customer, event);

    // Update attributes from event data
    if (event.customerData) {
      customer.attributes = { ...customer.attributes, ...event.customerData };
    }

    // Generate AI insights
    customer.aiInsights = await this.generateAIInsights(customer, event);

    this.customerProfiles.set(customer.id, customer);
    return customer;
  }

  async determineNextStage(customer, event, currentStage) {
    const stageTransitionScore = await this.calculateStageTransitionScore(
      customer, 
      event, 
      currentStage
    );

    // AI-powered stage determination
    for (const nextStageName of currentStage.nextStages) {
      const nextStage = this.journeyStages.get(nextStageName);
      const transitionProbability = this.calculateTransitionProbability(
        customer,
        event,
        currentStage,
        nextStage
      );

      if (transitionProbability > 0.7) {
        return nextStageName;
      }
    }

    return customer.currentStage; // Stay in current stage
  }

  async executeStageTransition(customer, fromStage, toStage, event) {
    // Update customer stage
    customer.currentStage = toStage;
    customer.stageHistory.push({
      stage: toStage,
      enteredAt: new Date(),
      trigger: event.type,
      fromStage: fromStage.name
    });

    // Execute transition actions
    await this.executeTransitionActions(customer, fromStage, toStage, event);

    // Notify services about stage change
    await this.notifyServicesOfStageChange(customer, fromStage, toStage);

    this.emit('stage_transition', {
      customerId: customer.id,
      fromStage: fromStage.name,
      toStage,
      event,
      timestamp: new Date()
    });
  }

  async triggerStageAutomations(customer, stage, event) {
    for (const automationName of stage.automations) {
      await this.executeAutomation(automationName, customer, event);
    }
  }

  async executeAutomation(automationName, customer, event) {
    switch (automationName) {
      case 'welcome_sequence':
        await this.sendWelcomeSequence(customer);
        break;
      case 'lead_scoring':
        await this.updateLeadScore(customer);
        break;
      case 'sales_notification':
        await this.notifySalesTeam(customer, event);
        break;
      case 'onboarding_sequence':
        await this.startOnboardingSequence(customer);
        break;
      case 'retention_campaign':
        await this.startRetentionCampaign(customer);
        break;
      default:
        console.log(`Unknown automation: ${automationName}`);
    }
  }

  async applyAutomationRules(customer, event) {
    for (const [ruleName, rule] of this.automationRules) {
      if (rule.aiEnabled && rule.condition(customer, event)) {
        await this.executeRuleAction(rule.action, customer, event);
      }
    }
  }

  // AI Scoring Methods
  calculateEngagementScore(customer, event) {
    let score = customer.scores.engagement || 0;
    
    // Event-based scoring
    const eventScores = {
      'page_view': 0.05,
      'content_download': 0.15,
      'form_submission': 0.25,
      'demo_request': 0.4,
      'trial_started': 0.6,
      'purchase_completed': 1.0
    };

    score += eventScores[event.type] || 0;

    // Time-based decay
    const daysSinceLastActivity = this.getDaysSinceLastActivity(customer);
    if (daysSinceLastActivity > 7) {
      score *= 0.9; // Decay engagement over time
    }

    // Frequency bonus
    const recentTouchpoints = customer.touchpoints.filter(
      tp => new Date() - new Date(tp.timestamp) < 7 * 24 * 60 * 60 * 1000
    );
    if (recentTouchpoints.length > 5) {
      score *= 1.2; // Boost for high frequency
    }

    return Math.min(score, 1.0);
  }

  calculateIntentScore(customer, event) {
    let score = customer.scores.intent || 0;

    // High-intent events
    const intentEvents = {
      'pricing_inquiry': 0.6,
      'demo_request': 0.7,
      'trial_started': 0.8,
      'proposal_requested': 0.9,
      'purchase_completed': 1.0
    };

    score += intentEvents[event.type] || 0;

    // Behavioral signals
    if (event.data) {
      if (event.data.timeOnPage > 300) score += 0.1; // 5+ minutes
      if (event.data.pagesViewed > 5) score += 0.1;
      if (event.data.returnVisitor) score += 0.15;
    }

    return Math.min(score, 1.0);
  }

  calculateFitScore(customer, event) {
    let score = customer.scores.fit || 0;

    // Company size fit
    if (customer.attributes.companySize) {
      const idealSizes = ['51-200', '201-500', '501-1000'];
      if (idealSizes.includes(customer.attributes.companySize)) {
        score += 0.3;
      }
    }

    // Industry fit
    if (customer.attributes.industry) {
      const targetIndustries = ['technology', 'finance', 'healthcare', 'education'];
      if (targetIndustries.includes(customer.attributes.industry.toLowerCase())) {
        score += 0.3;
      }
    }

    // Role fit
    if (customer.attributes.jobTitle) {
      const decisionMakers = ['ceo', 'cto', 'vp', 'director', 'manager'];
      const title = customer.attributes.jobTitle.toLowerCase();
      if (decisionMakers.some(role => title.includes(role))) {
        score += 0.4;
      }
    }

    return Math.min(score, 1.0);
  }

  calculateChurnRisk(customer, event) {
    if (customer.currentStage !== 'customer') return 0;

    let risk = 0;

    // Engagement decline
    const recentEngagement = this.getRecentEngagementTrend(customer);
    if (recentEngagement < 0) risk += 0.3;

    // Support ticket volume
    const supportTickets = customer.touchpoints.filter(
      tp => tp.type === 'support_ticket'
    );
    if (supportTickets.length > 3) risk += 0.2;

    // Usage decline (if available)
    if (event.data && event.data.usageMetrics) {
      const usageTrend = event.data.usageMetrics.trend;
      if (usageTrend < -0.2) risk += 0.4;
    }

    // Payment issues
    if (event.type === 'payment_failed') risk += 0.5;

    return Math.min(risk, 1.0);
  }

  calculateTransitionProbability(customer, event, fromStage, toStage) {
    const baseScore = customer.scores.engagement * 0.4 + 
                     customer.scores.intent * 0.4 + 
                     customer.scores.fit * 0.2;

    // Stage-specific modifiers
    const stageModifiers = {
      'visitor->lead': customer.scores.intent > 0.3 ? 1.2 : 0.8,
      'lead->opportunity': customer.scores.engagement > 0.5 ? 1.3 : 0.7,
      'opportunity->customer': customer.scores.fit > 0.6 ? 1.4 : 0.6
    };

    const transitionKey = `${fromStage.name}->${toStage.name}`;
    const modifier = stageModifiers[transitionKey] || 1.0;

    return Math.min(baseScore * modifier, 1.0);
  }

  async generateAIInsights(customer, event) {
    return {
      nextBestAction: this.predictNextBestAction(customer, event),
      churnRisk: customer.scores.churnRisk,
      conversionProbability: this.calculateConversionProbability(customer),
      recommendedContent: await this.recommendContent(customer),
      optimalContactTime: this.predictOptimalContactTime(customer),
      personalizedMessage: this.generatePersonalizedMessage(customer, event)
    };
  }

  predictNextBestAction(customer, event) {
    const stage = customer.currentStage;
    const scores = customer.scores;

    if (stage === 'visitor' && scores.intent > 0.4) {
      return 'offer_demo';
    } else if (stage === 'lead' && scores.engagement > 0.6) {
      return 'schedule_call';
    } else if (stage === 'opportunity' && scores.fit > 0.7) {
      return 'send_proposal';
    } else if (stage === 'customer' && scores.churnRisk > 0.5) {
      return 'retention_outreach';
    }

    return 'nurture_content';
  }

  // Service Integration Methods
  async sendWelcomeSequence(customer) {
    try {
      await axios.post(`${this.services.mautic}/api/campaigns/welcome/trigger`, {
        contactId: customer.id,
        customerData: customer.attributes
      });
    } catch (error) {
      console.error('Welcome sequence error:', error);
    }
  }

  async updateLeadScore(customer) {
    try {
      const totalScore = Math.round(
        (customer.scores.engagement + customer.scores.intent + customer.scores.fit) * 100 / 3
      );

      await axios.put(`${this.services.espocrm}/api/v1/Lead/${customer.id}`, {
        score: totalScore,
        stage: customer.currentStage
      });
    } catch (error) {
      console.error('Lead score update error:', error);
    }
  }

  async notifySalesTeam(customer, event) {
    try {
      await axios.post(`${this.services.chatwoot}/api/v1/notifications`, {
        type: 'sales_qualified_lead',
        customerId: customer.id,
        message: `High-intent lead: ${customer.attributes.name || customer.id}`,
        priority: customer.scores.intent > 0.8 ? 'high' : 'medium'
      });
    } catch (error) {
      console.error('Sales notification error:', error);
    }
  }

  // Utility Methods
  getDaysSinceLastActivity(customer) {
    if (!customer.touchpoints.length) return 0;
    
    const lastActivity = new Date(customer.touchpoints[customer.touchpoints.length - 1].timestamp);
    return Math.floor((new Date() - lastActivity) / (24 * 60 * 60 * 1000));
  }

  getRecentEngagementTrend(customer) {
    const recentTouchpoints = customer.touchpoints
      .filter(tp => new Date() - new Date(tp.timestamp) < 14 * 24 * 60 * 60 * 1000)
      .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

    if (recentTouchpoints.length < 4) return 0;

    const firstHalf = recentTouchpoints.slice(0, Math.floor(recentTouchpoints.length / 2));
    const secondHalf = recentTouchpoints.slice(Math.floor(recentTouchpoints.length / 2));

    return secondHalf.length - firstHalf.length;
  }

  calculateConversionProbability(customer) {
    const weights = {
      engagement: 0.3,
      intent: 0.4,
      fit: 0.3
    };

    return Object.keys(weights).reduce((prob, key) => {
      return prob + (customer.scores[key] * weights[key]);
    }, 0);
  }

  async recommendContent(customer) {
    // AI-powered content recommendation based on stage and attributes
    const contentMap = {
      visitor: ['blog_posts', 'whitepapers', 'webinars'],
      lead: ['case_studies', 'product_demos', 'comparison_guides'],
      opportunity: ['roi_calculators', 'implementation_guides', 'testimonials'],
      customer: ['best_practices', 'advanced_features', 'success_stories']
    };

    return contentMap[customer.currentStage] || [];
  }

  predictOptimalContactTime(customer) {
    // Analyze touchpoint timestamps to predict best contact time
    const touchpointHours = customer.touchpoints.map(tp => 
      new Date(tp.timestamp).getHours()
    );

    if (touchpointHours.length === 0) return '10:00';

    // Find most common hour
    const hourCounts = {};
    touchpointHours.forEach(hour => {
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    });

    const optimalHour = Object.keys(hourCounts).reduce((a, b) => 
      hourCounts[a] > hourCounts[b] ? a : b
    );

    return `${optimalHour}:00`;
  }

  generatePersonalizedMessage(customer, event) {
    const name = customer.attributes.name || 'there';
    const company = customer.attributes.company || 'your company';
    
    const messages = {
      visitor: `Hi ${name}! Thanks for visiting our site. Would you like to learn how we can help ${company}?`,
      lead: `Hi ${name}! I noticed you're interested in our solution. Would you like to schedule a quick demo?`,
      opportunity: `Hi ${name}! Based on your interest, I think our solution could be perfect for ${company}. Shall we discuss next steps?`,
      customer: `Hi ${name}! How is everything going with your implementation? Any questions or feedback?`
    };

    return messages[customer.currentStage] || `Hi ${name}! How can we help you today?`;
  }

  // Public API Methods
  getCustomerJourney(customerId) {
    return this.customerProfiles.get(customerId);
  }

  getAllActiveJourneys() {
    return Array.from(this.customerProfiles.values());
  }

  getJourneyAnalytics() {
    const journeys = this.getAllActiveJourneys();
    const stageDistribution = {};
    
    journeys.forEach(journey => {
      stageDistribution[journey.currentStage] = 
        (stageDistribution[journey.currentStage] || 0) + 1;
    });

    return {
      totalJourneys: journeys.length,
      stageDistribution,
      averageEngagement: journeys.reduce((sum, j) => sum + j.scores.engagement, 0) / journeys.length,
      averageIntent: journeys.reduce((sum, j) => sum + j.scores.intent, 0) / journeys.length,
      conversionRate: journeys.filter(j => j.currentStage === 'customer').length / journeys.length
    };
  }
}

module.exports = IntelligentJourneyOrchestrator;
