const { GoogleGenerativeAI } = require('@google/generative-ai');
const { supabase } = require('../lib/database');
const { MarketingAPI } = require('../integrations/marketing');
const { AnalyticsService } = require('./AnalyticsService');
const { KnowledgeBaseService } = require('./KnowledgeBaseService');
const { CustomerDataService } = require('./CustomerDataService');
const { EscalationService } = require('./EscalationService');

class GeminiAIOrchestrator {
  constructor() {
    this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
    this.knowledgeBase = new KnowledgeBaseService();
    this.customerData = new CustomerDataService();
    this.analytics = new AnalyticsService();
    this.escalation = new EscalationService();
    
    // Multi-tenant context cache
    this.tenantContexts = new Map();
  }

  async processCustomerInteraction(interaction) {
    try {
      const { 
        tenantId, 
        customerId, 
        message, 
        channel, 
        conversationId,
        customerPhone,
        customerEmail 
      } = interaction;

      // Get tenant-specific context
      const tenantContext = await this.getTenantContext(tenantId);
      
      // Retrieve customer data
      const customerData = await this.customerData.getCustomerProfile(
        customerId, 
        tenantId, 
        customerPhone, 
        customerEmail
      );

      // Get relevant knowledge base content
      const knowledgeContext = await this.knowledgeBase.searchRelevantContent(
        message, 
        tenantId
      );

      // Analyze customer intent and sentiment
      const intentAnalysis = await this.analyzeCustomerIntent(
        message, 
        customerData, 
        tenantContext
      );

      // Generate AI response
      const aiResponse = await this.generateResponse({
        message,
        customerData,
        knowledgeContext,
        tenantContext,
        intentAnalysis,
        conversationHistory: await this.getConversationHistory(conversationId)
      });

      // Check if escalation is needed
      const escalationNeeded = await this.checkEscalationCriteria(
        intentAnalysis, 
        aiResponse, 
        customerData
      );

      if (escalationNeeded) {
        await this.escalation.createEscalation({
          tenantId,
          customerId,
          conversationId,
          reason: escalationNeeded.reason,
          priority: escalationNeeded.priority,
          context: {
            customerData,
            intentAnalysis,
            lastMessages: await this.getRecentMessages(conversationId, 5)
          }
        });
      }

      // Update analytics and marketing data
      await this.updateAnalyticsAndMarketing({
        tenantId,
        customerId,
        intentAnalysis,
        aiResponse,
        channel,
        escalationNeeded
      });

      // Log interaction for learning
      await this.logInteractionForLearning({
        tenantId,
        interaction,
        response: aiResponse,
        customerData,
        intentAnalysis
      });

      return {
        response: aiResponse,
        escalated: !!escalationNeeded,
        confidence: intentAnalysis.confidence,
        suggestedActions: aiResponse.suggestedActions,
        customerInsights: this.extractCustomerInsights(customerData, intentAnalysis)
      };

    } catch (error) {
      console.error('AI Orchestrator Error:', error);
      
      // Fallback response
      return {
        response: {
          text: "I apologize, but I'm experiencing technical difficulties. Let me connect you with a human agent who can assist you better.",
          type: 'fallback'
        },
        escalated: true,
        confidence: 0,
        error: error.message
      };
    }
  }

  async getTenantContext(tenantId) {
    if (this.tenantContexts.has(tenantId)) {
      return this.tenantContexts.get(tenantId);
    }

    const { data: tenant } = await supabase
      .from('tenants')
      .select(`
        *,
        ai_settings:ai_settings(*),
        knowledge_base:knowledge_base_entries(*),
        custom_prompts:custom_prompts(*)
      `)
      .eq('id', tenantId)
      .single();

    const context = {
      companyName: tenant.company_name,
      industry: tenant.industry,
      supportStyle: tenant.ai_settings?.support_style || 'professional',
      customPrompts: tenant.custom_prompts || [],
      businessHours: tenant.ai_settings?.business_hours,
      escalationRules: tenant.ai_settings?.escalation_rules,
      knowledgeBase: tenant.knowledge_base || [],
      brandVoice: tenant.ai_settings?.brand_voice || 'helpful and professional'
    };

    this.tenantContexts.set(tenantId, context);
    return context;
  }

  async analyzeCustomerIntent(message, customerData, tenantContext) {
    const prompt = `
      Analyze the following customer message and provide intent classification:
      
      Customer Message: "${message}"
      Customer History: ${JSON.stringify(customerData.summary)}
      Company Context: ${tenantContext.companyName} - ${tenantContext.industry}
      
      Provide analysis in JSON format:
      {
        "intent": "primary intent category",
        "subIntent": "specific intent",
        "sentiment": "positive/neutral/negative",
        "urgency": "low/medium/high/critical",
        "confidence": 0.0-1.0,
        "entities": ["extracted entities"],
        "customerEmotion": "detected emotion",
        "requiresHuman": boolean,
        "suggestedCategory": "support category"
      }
    `;

    const result = await this.model.generateContent(prompt);
    const response = result.response.text();
    
    try {
      return JSON.parse(response);
    } catch (error) {
      // Fallback parsing
      return {
        intent: 'general_inquiry',
        sentiment: 'neutral',
        urgency: 'medium',
        confidence: 0.5,
        requiresHuman: false
      };
    }
  }

  async generateResponse({ message, customerData, knowledgeContext, tenantContext, intentAnalysis, conversationHistory }) {
    const systemPrompt = `
      You are an AI customer service agent for ${tenantContext.companyName}.
      
      Company Details:
      - Industry: ${tenantContext.industry}
      - Brand Voice: ${tenantContext.brandVoice}
      - Support Style: ${tenantContext.supportStyle}
      
      Customer Information:
      - Name: ${customerData.name}
      - Tier: ${customerData.tier}
      - Purchase History: ${customerData.purchaseHistory?.length || 0} orders
      - Previous Issues: ${customerData.previousIssues?.length || 0}
      - Satisfaction Score: ${customerData.satisfactionScore}/10
      
      Intent Analysis:
      - Primary Intent: ${intentAnalysis.intent}
      - Sentiment: ${intentAnalysis.sentiment}
      - Urgency: ${intentAnalysis.urgency}
      
      Knowledge Base Context:
      ${knowledgeContext.map(kb => `- ${kb.title}: ${kb.content}`).join('\n')}
      
      Conversation History:
      ${conversationHistory.map(msg => `${msg.sender}: ${msg.content}`).join('\n')}
      
      Custom Instructions:
      ${tenantContext.customPrompts.map(p => p.content).join('\n')}
      
      Provide a helpful, accurate response that:
      1. Addresses the customer's specific need
      2. Uses the knowledge base information when relevant
      3. Maintains the company's brand voice
      4. Suggests next steps or actions
      5. Offers proactive help based on customer history
      
      Format response as JSON:
      {
        "text": "main response text",
        "suggestedActions": ["action1", "action2"],
        "followUpQuestions": ["question1", "question2"],
        "resourceLinks": [{"title": "link title", "url": "url"}],
        "estimatedResolutionTime": "time estimate",
        "requiresFollowUp": boolean,
        "confidence": 0.0-1.0
      }
    `;

    const result = await this.model.generateContent([
      { role: 'system', parts: [{ text: systemPrompt }] },
      { role: 'user', parts: [{ text: message }] }
    ]);

    const response = result.response.text();
    
    try {
      return JSON.parse(response);
    } catch (error) {
      return {
        text: response,
        confidence: 0.7,
        suggestedActions: [],
        followUpQuestions: [],
        resourceLinks: []
      };
    }
  }

  async checkEscalationCriteria(intentAnalysis, aiResponse, customerData) {
    const escalationRules = [
      {
        condition: intentAnalysis.urgency === 'critical',
        reason: 'Critical urgency detected',
        priority: 'high'
      },
      {
        condition: intentAnalysis.sentiment === 'negative' && customerData.tier === 'premium',
        reason: 'Negative sentiment from premium customer',
        priority: 'high'
      },
      {
        condition: aiResponse.confidence < 0.6,
        reason: 'Low AI confidence in response',
        priority: 'medium'
      },
      {
        condition: intentAnalysis.requiresHuman,
        reason: 'Human intervention required by intent analysis',
        priority: 'medium'
      },
      {
        condition: customerData.escalationCount > 2,
        reason: 'Multiple recent escalations',
        priority: 'high'
      }
    ];

    for (const rule of escalationRules) {
      if (rule.condition) {
        return {
          reason: rule.reason,
          priority: rule.priority
        };
      }
    }

    return null;
  }

  async updateAnalyticsAndMarketing({ tenantId, customerId, intentAnalysis, aiResponse, channel, escalationNeeded }) {
    // Update customer analytics
    await this.analytics.recordInteraction({
      tenantId,
      customerId,
      channel,
      intent: intentAnalysis.intent,
      sentiment: intentAnalysis.sentiment,
      resolved: !escalationNeeded,
      responseTime: Date.now(),
      aiConfidence: aiResponse.confidence
    });

    // Update marketing data based on intent
    if (intentAnalysis.intent === 'product_interest') {
      await MarketingAPI.updateLeadScore(customerId, 15);
      await MarketingAPI.addTag(customerId, 'product-interested');
    }

    if (intentAnalysis.intent === 'purchase_intent') {
      await MarketingAPI.updateLeadScore(customerId, 25);
      await MarketingAPI.triggerCampaign(customerId, 'purchase-ready');
    }

    if (intentAnalysis.sentiment === 'negative') {
      await MarketingAPI.addTag(customerId, 'at-risk');
      await MarketingAPI.triggerCampaign(customerId, 'retention');
    }

    // Update customer journey stage
    await this.updateCustomerJourneyStage(customerId, intentAnalysis, tenantId);
  }

  async updateCustomerJourneyStage(customerId, intentAnalysis, tenantId) {
    const stageMapping = {
      'product_interest': 'consideration',
      'purchase_intent': 'intent',
      'support_request': 'retention',
      'complaint': 'retention',
      'general_inquiry': 'awareness'
    };

    const newStage = stageMapping[intentAnalysis.intent] || 'awareness';

    await supabase
      .from('customer_journey_stages')
      .upsert({
        customer_id: customerId,
        tenant_id: tenantId,
        current_stage: newStage,
        updated_at: new Date().toISOString(),
        last_interaction_type: intentAnalysis.intent
      });
  }

  async logInteractionForLearning({ tenantId, interaction, response, customerData, intentAnalysis }) {
    await supabase
      .from('ai_learning_logs')
      .insert({
        tenant_id: tenantId,
        customer_id: interaction.customerId,
        conversation_id: interaction.conversationId,
        input_message: interaction.message,
        ai_response: response.text,
        intent_detected: intentAnalysis.intent,
        confidence_score: response.confidence,
        customer_satisfaction: null, // To be updated via feedback
        escalated: response.escalated,
        channel: interaction.channel,
        created_at: new Date().toISOString()
      });
  }

  async getConversationHistory(conversationId, limit = 10) {
    const { data: messages } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false })
      .limit(limit);

    return (messages || []).reverse().map(msg => ({
      sender: msg.sender_type === 'user' ? 'Customer' : 'Agent',
      content: msg.content,
      timestamp: msg.created_at
    }));
  }

  async getRecentMessages(conversationId, count) {
    const { data: messages } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false })
      .limit(count);

    return messages || [];
  }

  extractCustomerInsights(customerData, intentAnalysis) {
    return {
      riskLevel: this.calculateRiskLevel(customerData, intentAnalysis),
      opportunityScore: this.calculateOpportunityScore(customerData, intentAnalysis),
      nextBestAction: this.suggestNextBestAction(customerData, intentAnalysis),
      personalizedOffers: this.generatePersonalizedOffers(customerData)
    };
  }

  calculateRiskLevel(customerData, intentAnalysis) {
    let riskScore = 0;
    
    if (intentAnalysis.sentiment === 'negative') riskScore += 30;
    if (customerData.satisfactionScore < 6) riskScore += 25;
    if (customerData.escalationCount > 1) riskScore += 20;
    if (intentAnalysis.intent === 'complaint') riskScore += 25;
    
    if (riskScore >= 70) return 'high';
    if (riskScore >= 40) return 'medium';
    return 'low';
  }

  calculateOpportunityScore(customerData, intentAnalysis) {
    let opportunityScore = 0;
    
    if (intentAnalysis.intent === 'product_interest') opportunityScore += 30;
    if (intentAnalysis.intent === 'purchase_intent') opportunityScore += 50;
    if (customerData.tier === 'premium') opportunityScore += 20;
    if (customerData.purchaseHistory?.length > 5) opportunityScore += 15;
    
    return Math.min(100, opportunityScore);
  }

  suggestNextBestAction(customerData, intentAnalysis) {
    if (intentAnalysis.intent === 'purchase_intent') {
      return 'Offer personalized discount or demo';
    }
    if (intentAnalysis.sentiment === 'negative') {
      return 'Proactive retention outreach';
    }
    if (customerData.tier === 'premium') {
      return 'VIP support escalation';
    }
    return 'Continue nurturing relationship';
  }

  generatePersonalizedOffers(customerData) {
    const offers = [];
    
    if (customerData.purchaseHistory?.length > 3) {
      offers.push('Loyalty discount available');
    }
    if (customerData.tier === 'premium') {
      offers.push('Exclusive premium features');
    }
    if (customerData.lastPurchase && this.daysSince(customerData.lastPurchase) > 90) {
      offers.push('Win-back special offer');
    }
    
    return offers;
  }

  daysSince(date) {
    return Math.floor((Date.now() - new Date(date).getTime()) / (1000 * 60 * 60 * 24));
  }

  // Inbound call handling
  async handleInboundCall(callData) {
    const { tenantId, phoneNumber, callId } = callData;
    
    // Lookup customer by phone
    const customerData = await this.customerData.getCustomerByPhone(phoneNumber, tenantId);
    
    if (customerData) {
      // Create conversation record
      const { data: conversation } = await supabase
        .from('conversations')
        .insert({
          tenant_id: tenantId,
          customer_id: customerData.id,
          channel: 'phone',
          status: 'active',
          call_id: callId,
          created_at: new Date().toISOString()
        })
        .select()
        .single();

      return {
        customerFound: true,
        customerData,
        conversationId: conversation.id,
        greeting: `Hello ${customerData.name}, thank you for calling ${customerData.companyName}. I can see your account and I'm ready to help you today.`
      };
    }

    return {
      customerFound: false,
      greeting: "Thank you for calling. I'd be happy to help you today. May I have your phone number or email to pull up your account?"
    };
  }

  // Batch processing for high volume
  async processBatchInteractions(interactions) {
    const results = await Promise.allSettled(
      interactions.map(interaction => this.processCustomerInteraction(interaction))
    );

    return results.map((result, index) => ({
      interactionId: interactions[index].id,
      success: result.status === 'fulfilled',
      result: result.status === 'fulfilled' ? result.value : null,
      error: result.status === 'rejected' ? result.reason : null
    }));
  }

  // Performance monitoring
  async getPerformanceMetrics(tenantId, timeRange = '24h') {
    const { data: metrics } = await supabase
      .from('ai_performance_metrics')
      .select('*')
      .eq('tenant_id', tenantId)
      .gte('created_at', this.getTimeRangeStart(timeRange));

    return {
      totalInteractions: metrics?.length || 0,
      averageConfidence: this.calculateAverage(metrics, 'confidence_score'),
      escalationRate: this.calculateEscalationRate(metrics),
      customerSatisfaction: this.calculateAverage(metrics, 'customer_satisfaction'),
      responseTime: this.calculateAverage(metrics, 'response_time'),
      resolutionRate: this.calculateResolutionRate(metrics)
    };
  }

  calculateAverage(data, field) {
    if (!data || data.length === 0) return 0;
    const values = data.filter(item => item[field] !== null).map(item => item[field]);
    return values.length > 0 ? values.reduce((sum, val) => sum + val, 0) / values.length : 0;
  }

  calculateEscalationRate(data) {
    if (!data || data.length === 0) return 0;
    const escalated = data.filter(item => item.escalated).length;
    return (escalated / data.length) * 100;
  }

  calculateResolutionRate(data) {
    if (!data || data.length === 0) return 0;
    const resolved = data.filter(item => !item.escalated).length;
    return (resolved / data.length) * 100;
  }

  getTimeRangeStart(range) {
    const now = new Date();
    switch (range) {
      case '1h': return new Date(now.getTime() - 60 * 60 * 1000).toISOString();
      case '24h': return new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
      case '7d': return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
      case '30d': return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
      default: return new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
    }
  }
}

module.exports = { GeminiAIOrchestrator };
