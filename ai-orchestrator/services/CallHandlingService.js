const { supabase } = require('../lib/database');
const { GeminiAIOrchestrator } = require('./GeminiAIOrchestrator');
const { CustomerDataService } = require('./CustomerDataService');
const { VoiceService } = require('./VoiceService');

class CallHandlingService {
  constructor() {
    this.aiOrchestrator = new GeminiAIOrchestrator();
    this.customerData = new CustomerDataService();
    this.voiceService = new VoiceService();
    this.activeCalls = new Map();
  }

  async handleInboundCall(callData) {
    const { 
      callId, 
      phoneNumber, 
      tenantId, 
      callerId,
      timestamp = new Date().toISOString() 
    } = callData;

    try {
      // Look up customer by phone number
      const customerProfile = await this.customerData.getCustomerByPhone(phoneNumber, tenantId);
      
      // Create call session
      const callSession = await this.createCallSession({
        callId,
        phoneNumber,
        tenantId,
        customerId: customerProfile?.id,
        timestamp
      });

      // Generate personalized greeting
      const greeting = await this.generatePersonalizedGreeting(customerProfile, tenantId);
      
      // Initialize voice interaction
      const voiceResponse = await this.voiceService.generateSpeech(greeting.text, {
        voice: 'professional',
        speed: 'normal',
        language: 'en-US'
      });

      // Store active call session
      this.activeCalls.set(callId, {
        session: callSession,
        customer: customerProfile,
        tenantId,
        startTime: Date.now(),
        conversationHistory: [],
        currentContext: greeting.context
      });

      return {
        success: true,
        callId,
        sessionId: callSession.id,
        greeting: greeting.text,
        voiceResponse,
        customerFound: !!customerProfile?.id,
        customerData: customerProfile ? {
          name: customerProfile.name,
          tier: customerProfile.tier,
          recentIssues: customerProfile.previousIssues?.slice(0, 3),
          accountStatus: this.determineAccountStatus(customerProfile)
        } : null
      };

    } catch (error) {
      console.error('Error handling inbound call:', error);
      return {
        success: false,
        error: error.message,
        fallbackGreeting: "Thank you for calling. Please hold while we connect you to an agent."
      };
    }
  }

  async createCallSession(callData) {
    const { data: session, error } = await supabase
      .from('call_sessions')
      .insert({
        call_id: callData.callId,
        tenant_id: callData.tenantId,
        customer_id: callData.customerId,
        phone_number: callData.phoneNumber,
        status: 'active',
        started_at: callData.timestamp,
        channel: 'phone',
        ai_handled: true
      })
      .select()
      .single();

    if (error) throw error;
    return session;
  }

  async generatePersonalizedGreeting(customerProfile, tenantId) {
    // Get tenant settings for personalization
    const { data: tenantSettings } = await supabase
      .from('tenants')
      .select('company_name, ai_settings')
      .eq('id', tenantId)
      .single();

    const companyName = tenantSettings?.company_name || 'our company';
    const aiSettings = tenantSettings?.ai_settings || {};

    if (customerProfile?.id) {
      // Existing customer greeting
      const recentIssues = customerProfile.previousIssues?.length || 0;
      const tier = customerProfile.tier;
      const riskLevel = customerProfile.riskScore;

      let greeting = `Hello ${customerProfile.name}, thank you for calling ${companyName}. `;
      
      if (tier === 'premium' || tier === 'gold') {
        greeting += `As one of our valued ${tier} customers, I'm here to provide you with priority support. `;
      }

      if (recentIssues > 0) {
        greeting += `I can see your account history and I'm ready to help you today. `;
      }

      if (riskLevel > 60) {
        greeting += `I want to make sure we address any concerns you might have. `;
      }

      greeting += `How can I assist you?`;

      return {
        text: greeting,
        context: {
          customerType: 'existing',
          tier,
          riskLevel,
          recentIssues,
          personalizedService: true
        }
      };
    } else {
      // New customer greeting
      const greeting = `Thank you for calling ${companyName}. I'm your AI assistant and I'm here to help you today. May I have your phone number or email to better assist you?`;
      
      return {
        text: greeting,
        context: {
          customerType: 'new',
          needsIdentification: true,
          personalizedService: false
        }
      };
    }
  }

  async processVoiceInput(callId, audioData, transcription = null) {
    const callSession = this.activeCalls.get(callId);
    if (!callSession) {
      throw new Error('Call session not found');
    }

    try {
      // Transcribe audio if not provided
      let customerMessage = transcription;
      if (!customerMessage && audioData) {
        customerMessage = await this.voiceService.transcribeAudio(audioData);
      }

      if (!customerMessage) {
        throw new Error('Unable to process voice input');
      }

      // Add to conversation history
      callSession.conversationHistory.push({
        type: 'customer',
        content: customerMessage,
        timestamp: new Date().toISOString()
      });

      // Process with AI orchestrator
      const aiResponse = await this.aiOrchestrator.processCustomerInteraction({
        tenantId: callSession.tenantId,
        customerId: callSession.customer?.id,
        message: customerMessage,
        channel: 'phone',
        conversationId: callSession.session.id,
        customerPhone: callSession.session.phone_number,
        context: {
          callSession: true,
          conversationHistory: callSession.conversationHistory,
          customerContext: callSession.currentContext
        }
      });

      // Generate voice response
      const voiceResponse = await this.voiceService.generateSpeech(
        aiResponse.response.text,
        this.getVoiceSettings(callSession.customer)
      );

      // Add AI response to history
      callSession.conversationHistory.push({
        type: 'ai',
        content: aiResponse.response.text,
        timestamp: new Date().toISOString(),
        confidence: aiResponse.confidence
      });

      // Update call session in database
      await this.updateCallSession(callSession.session.id, {
        last_interaction: new Date().toISOString(),
        interaction_count: callSession.conversationHistory.length,
        ai_confidence: aiResponse.confidence
      });

      // Handle escalation if needed
      if (aiResponse.escalated) {
        await this.handleCallEscalation(callId, aiResponse);
      }

      return {
        success: true,
        transcription: customerMessage,
        aiResponse: aiResponse.response.text,
        voiceResponse,
        escalated: aiResponse.escalated,
        confidence: aiResponse.confidence,
        suggestedActions: aiResponse.suggestedActions,
        nextSteps: this.determineNextSteps(aiResponse, callSession)
      };

    } catch (error) {
      console.error('Error processing voice input:', error);
      
      // Fallback response
      const fallbackText = "I apologize, but I'm having trouble understanding. Let me connect you with a human agent who can better assist you.";
      const fallbackVoice = await this.voiceService.generateSpeech(fallbackText);
      
      await this.handleCallEscalation(callId, { reason: 'Technical difficulty' });
      
      return {
        success: false,
        error: error.message,
        fallbackResponse: fallbackText,
        voiceResponse: fallbackVoice,
        escalated: true
      };
    }
  }

  async handleCallEscalation(callId, escalationData) {
    const callSession = this.activeCalls.get(callId);
    if (!callSession) return;

    try {
      // Find available agent
      const { data: availableAgent } = await supabase
        .from('agents')
        .select('*')
        .eq('tenant_id', callSession.tenantId)
        .eq('status', 'available')
        .eq('phone_support', true)
        .limit(1)
        .single();

      if (availableAgent) {
        // Transfer call to agent
        await this.transferCallToAgent(callId, availableAgent);
        
        // Update call session
        await this.updateCallSession(callSession.session.id, {
          status: 'transferred',
          assigned_to: availableAgent.id,
          escalated_at: new Date().toISOString(),
          escalation_reason: escalationData.reason
        });

        return {
          transferred: true,
          agent: availableAgent,
          message: `I'm transferring you to ${availableAgent.name} who will be able to help you further. Please hold for just a moment.`
        };
      } else {
        // No agents available - create callback request
        await this.createCallbackRequest(callSession);
        
        return {
          transferred: false,
          callbackScheduled: true,
          message: "I apologize, but all our agents are currently busy. I've scheduled a callback for you within the next hour. Is there anything else I can help you with in the meantime?"
        };
      }

    } catch (error) {
      console.error('Error handling call escalation:', error);
      return {
        transferred: false,
        error: error.message
      };
    }
  }

  async transferCallToAgent(callId, agent) {
    // Notify agent of incoming transfer
    await supabase
      .from('agent_notifications')
      .insert({
        agent_id: agent.id,
        type: 'call_transfer',
        title: 'Incoming Call Transfer',
        message: `Call transfer from AI assistant - Customer: ${this.activeCalls.get(callId)?.customer?.name || 'Unknown'}`,
        priority: 'high',
        call_id: callId,
        created_at: new Date().toISOString()
      });

    // Update agent status
    await supabase
      .from('agents')
      .update({ 
        status: 'on_call',
        current_call_id: callId 
      })
      .eq('id', agent.id);
  }

  async createCallbackRequest(callSession) {
    await supabase
      .from('callback_requests')
      .insert({
        tenant_id: callSession.tenantId,
        customer_id: callSession.customer?.id,
        phone_number: callSession.session.phone_number,
        priority: this.determineCallbackPriority(callSession.customer),
        requested_at: new Date().toISOString(),
        status: 'pending',
        context: {
          originalCallId: callSession.session.call_id,
          conversationSummary: this.summarizeConversation(callSession.conversationHistory),
          customerTier: callSession.customer?.tier
        }
      });
  }

  async endCall(callId, reason = 'completed') {
    const callSession = this.activeCalls.get(callId);
    if (!callSession) return;

    try {
      const endTime = new Date().toISOString();
      const duration = Date.now() - callSession.startTime;

      // Update call session
      await this.updateCallSession(callSession.session.id, {
        status: 'completed',
        ended_at: endTime,
        duration: duration,
        end_reason: reason,
        total_interactions: callSession.conversationHistory.length
      });

      // Generate call summary
      const callSummary = await this.generateCallSummary(callSession);

      // Log customer interaction
      if (callSession.customer?.id) {
        await this.customerData.logCustomerInteraction(
          callSession.customer.id,
          callSession.tenantId,
          {
            channel: 'phone',
            type: 'call',
            content: callSummary.summary,
            outcome: callSummary.outcome,
            duration: duration
          }
        );
      }

      // Remove from active calls
      this.activeCalls.delete(callId);

      return {
        success: true,
        duration,
        summary: callSummary,
        totalInteractions: callSession.conversationHistory.length
      };

    } catch (error) {
      console.error('Error ending call:', error);
      this.activeCalls.delete(callId);
      return { success: false, error: error.message };
    }
  }

  async generateCallSummary(callSession) {
    const conversation = callSession.conversationHistory
      .map(msg => `${msg.type}: ${msg.content}`)
      .join('\n');

    const prompt = `
      Summarize this customer service call:
      
      Customer: ${callSession.customer?.name || 'Unknown'}
      Duration: ${Math.round((Date.now() - callSession.startTime) / 1000 / 60)} minutes
      
      Conversation:
      ${conversation}
      
      Provide a JSON summary with:
      {
        "summary": "brief call summary",
        "outcome": "resolved/escalated/callback_scheduled",
        "customerSatisfaction": "positive/neutral/negative",
        "keyIssues": ["issue1", "issue2"],
        "resolutionProvided": "description of resolution or next steps",
        "followUpRequired": boolean
      }
    `;

    try {
      const result = await this.aiOrchestrator.model.generateContent(prompt);
      const response = result.response.text();
      return JSON.parse(response);
    } catch (error) {
      return {
        summary: 'Call completed',
        outcome: 'completed',
        customerSatisfaction: 'neutral',
        keyIssues: [],
        resolutionProvided: 'AI assistance provided',
        followUpRequired: false
      };
    }
  }

  async updateCallSession(sessionId, updates) {
    await supabase
      .from('call_sessions')
      .update(updates)
      .eq('id', sessionId);
  }

  determineAccountStatus(customerProfile) {
    if (!customerProfile) return 'new';
    
    if (customerProfile.riskScore > 70) return 'at_risk';
    if (customerProfile.tier === 'premium') return 'vip';
    if (customerProfile.openTickets > 2) return 'needs_attention';
    return 'good_standing';
  }

  getVoiceSettings(customer) {
    const baseSettings = {
      voice: 'professional',
      speed: 'normal',
      language: 'en-US'
    };

    if (customer?.tier === 'premium') {
      baseSettings.voice = 'premium'; // More sophisticated voice
    }

    if (customer?.riskScore > 60) {
      baseSettings.tone = 'empathetic';
      baseSettings.speed = 'slow'; // Speak slower for upset customers
    }

    return baseSettings;
  }

  determineNextSteps(aiResponse, callSession) {
    const steps = [];

    if (aiResponse.escalated) {
      steps.push('Transfer to human agent');
    }

    if (aiResponse.suggestedActions?.length > 0) {
      steps.push(...aiResponse.suggestedActions);
    }

    if (callSession.customer?.riskScore > 60) {
      steps.push('Schedule follow-up call');
    }

    return steps;
  }

  determineCallbackPriority(customer) {
    if (!customer) return 'medium';
    
    if (customer.tier === 'premium') return 'high';
    if (customer.riskScore > 70) return 'high';
    if (customer.openTickets > 1) return 'medium';
    return 'low';
  }

  summarizeConversation(conversationHistory) {
    const customerMessages = conversationHistory
      .filter(msg => msg.type === 'customer')
      .map(msg => msg.content)
      .join('. ');
    
    return customerMessages.substring(0, 500) + (customerMessages.length > 500 ? '...' : '');
  }

  async getCallAnalytics(tenantId, timeRange = '30d') {
    const startDate = this.getTimeRangeStart(timeRange);
    
    const { data: calls } = await supabase
      .from('call_sessions')
      .select('*')
      .eq('tenant_id', tenantId)
      .gte('started_at', startDate);

    if (!calls || calls.length === 0) {
      return {
        totalCalls: 0,
        avgDuration: 0,
        resolutionRate: 0,
        escalationRate: 0,
        callbackRate: 0
      };
    }

    const totalCalls = calls.length;
    const resolvedCalls = calls.filter(c => c.status === 'completed').length;
    const escalatedCalls = calls.filter(c => c.status === 'transferred').length;
    const callbackCalls = calls.filter(c => c.end_reason === 'callback_scheduled').length;
    
    const avgDuration = calls
      .filter(c => c.duration)
      .reduce((sum, c) => sum + c.duration, 0) / totalCalls;

    return {
      totalCalls,
      avgDuration: avgDuration / 1000 / 60, // Convert to minutes
      resolutionRate: (resolvedCalls / totalCalls) * 100,
      escalationRate: (escalatedCalls / totalCalls) * 100,
      callbackRate: (callbackCalls / totalCalls) * 100,
      dailyVolume: this.calculateDailyCallVolume(calls)
    };
  }

  calculateDailyCallVolume(calls) {
    const dailyVolume = {};
    calls.forEach(call => {
      const date = call.started_at.split('T')[0];
      dailyVolume[date] = (dailyVolume[date] || 0) + 1;
    });
    
    return Object.entries(dailyVolume)
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => new Date(a.date) - new Date(b.date));
  }

  getTimeRangeStart(range) {
    const now = new Date();
    switch (range) {
      case '7d': return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
      case '30d': return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
      case '90d': return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000).toISOString();
      default: return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
    }
  }

  // Real-time call monitoring
  getActiveCallsStatus() {
    const activeCalls = Array.from(this.activeCalls.entries()).map(([callId, session]) => ({
      callId,
      customerId: session.customer?.id,
      customerName: session.customer?.name,
      duration: Date.now() - session.startTime,
      interactions: session.conversationHistory.length,
      status: 'active'
    }));

    return {
      totalActiveCalls: activeCalls.length,
      calls: activeCalls
    };
  }
}

module.exports = { CallHandlingService };
