const { GoogleGenerativeAI } = require('@google/generative-ai');
const WebSocket = require('ws');
const { supabase } = require('../lib/database');

class GeminiRealtimeService {
  constructor() {
    this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    this.activeSessions = new Map();
    this.realtimeModel = 'gemini-2.0-flash-exp'; // Latest realtime model
    this.wsConnections = new Map();
  }

  async startSession(callId, sessionData) {
    const { tenantId, customerId, context, outbound = false, purpose = 'support' } = sessionData;

    try {
      // Initialize Gemini Realtime session
      const model = this.genAI.getGenerativeModel({ 
        model: this.realtimeModel,
        generationConfig: {
          temperature: 0.7,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: 1024,
        }
      });

      // Get tenant-specific AI configuration
      const { data: tenantConfig } = await supabase
        .from('tenants')
        .select('ai_settings, company_name')
        .eq('id', tenantId)
        .single();

      const aiSettings = tenantConfig?.ai_settings || {};
      const companyName = tenantConfig?.company_name || 'FixiDesk';

      // Create system prompt for the AI agent
      const systemPrompt = this.buildSystemPrompt({
        companyName,
        aiSettings,
        context,
        outbound,
        purpose
      });

      // Start chat session with context
      const chat = model.startChat({
        history: [
          {
            role: 'user',
            parts: [{ text: systemPrompt }]
          },
          {
            role: 'model',
            parts: [{ text: 'I understand. I am ready to assist as your professional AI customer service agent. I will provide helpful, accurate, and empathetic support while following all the guidelines you\'ve provided.' }]
          }
        ]
      });

      // Store active session
      const session = {
        callId,
        tenantId,
        customerId,
        chat,
        model,
        context,
        outbound,
        purpose,
        startTime: Date.now(),
        conversationHistory: [],
        aiSettings,
        companyName,
        lastActivity: Date.now(),
        escalationScore: 0,
        customerSatisfactionScore: 5, // Start neutral
        keyTopics: [],
        resolvedIssues: [],
        pendingActions: []
      };

      this.activeSessions.set(callId, session);

      // Initialize WebSocket connection for real-time updates
      await this.initializeWebSocket(callId, session);

      return {
        success: true,
        sessionId: callId,
        message: 'Gemini Realtime session started successfully'
      };

    } catch (error) {
      console.error('Error starting Gemini Realtime session:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  async processInput(callId, inputData) {
    const { text, confidence, timestamp, audioData = null } = inputData;
    const session = this.activeSessions.get(callId);

    if (!session) {
      throw new Error('Session not found');
    }

    try {
      session.lastActivity = Date.now();

      // Add customer input to conversation history
      session.conversationHistory.push({
        role: 'customer',
        content: text,
        confidence,
        timestamp: new Date(timestamp).toISOString()
      });

      // Analyze customer sentiment and intent
      const analysis = await this.analyzeCustomerInput(text, session);
      
      // Update session metrics
      this.updateSessionMetrics(session, analysis);

      // Build context-aware prompt
      const contextualPrompt = this.buildContextualPrompt(text, session, analysis);

      // Get AI response using Gemini
      const result = await session.chat.sendMessage(contextualPrompt);
      const aiResponse = result.response.text();

      // Process and enhance AI response
      const processedResponse = await this.processAIResponse(aiResponse, session, analysis);

      // Add AI response to conversation history
      session.conversationHistory.push({
        role: 'ai',
        content: processedResponse.text,
        confidence: processedResponse.confidence,
        timestamp: new Date().toISOString(),
        intent: analysis.intent,
        sentiment: analysis.sentiment
      });

      // Check for escalation triggers
      const escalationCheck = this.checkEscalationTriggers(session, analysis);

      // Update database with interaction
      await this.logInteraction(callId, {
        customerInput: text,
        aiResponse: processedResponse.text,
        confidence: processedResponse.confidence,
        sentiment: analysis.sentiment,
        intent: analysis.intent,
        escalated: escalationCheck.shouldEscalate
      });

      // Send real-time updates via WebSocket
      await this.sendRealtimeUpdate(callId, {
        type: 'interaction',
        data: {
          customerInput: text,
          aiResponse: processedResponse.text,
          sentiment: analysis.sentiment,
          confidence: processedResponse.confidence,
          escalationScore: session.escalationScore
        }
      });

      return {
        success: true,
        response: processedResponse.text,
        confidence: processedResponse.confidence,
        escalated: escalationCheck.shouldEscalate,
        escalationReason: escalationCheck.reason,
        suggestedActions: processedResponse.suggestedActions,
        sentiment: analysis.sentiment,
        intent: analysis.intent,
        sessionMetrics: {
          escalationScore: session.escalationScore,
          satisfactionScore: session.customerSatisfactionScore,
          interactionCount: session.conversationHistory.length
        }
      };

    } catch (error) {
      console.error('Error processing input with Gemini:', error);
      
      // Fallback response
      return {
        success: false,
        response: "I apologize, but I'm experiencing technical difficulties. Let me connect you with a human agent who can better assist you.",
        confidence: 0.1,
        escalated: true,
        escalationReason: 'Technical error',
        error: error.message
      };
    }
  }

  buildSystemPrompt({ companyName, aiSettings, context, outbound, purpose }) {
    const basePrompt = `You are an advanced AI customer service agent for ${companyName}. You are having a phone conversation with a customer.

IMPORTANT GUIDELINES:
- Keep responses conversational and natural for phone calls
- Responses should be 1-3 sentences maximum for phone conversations
- Be empathetic, professional, and helpful
- Use the customer's name when appropriate
- If you cannot resolve an issue, offer to escalate to a human agent
- Always confirm understanding before taking actions
- Speak in a warm, friendly tone appropriate for voice calls

COMPANY INFORMATION:
- Company: ${companyName}
- Industry: Customer Support Platform
- Values: Excellence, Empathy, Efficiency

CONVERSATION TYPE: ${outbound ? 'Outbound Call' : 'Inbound Call'}
PURPOSE: ${purpose}`;

    if (context && context.name) {
      return basePrompt + `\n\nCUSTOMER CONTEXT:
- Name: ${context.name}
- Customer Tier: ${context.tier || 'Standard'}
- Account Status: ${context.accountStatus || 'Active'}
- Previous Issues: ${context.previousIssues?.length || 0} recorded
- Risk Score: ${context.riskScore || 'Low'}

Personalize your responses based on this customer information.`;
    }

    return basePrompt + '\n\nThis appears to be a new customer. Be extra welcoming and helpful.';
  }

  buildContextualPrompt(customerInput, session, analysis) {
    let prompt = `Customer just said: "${customerInput}"

CONVERSATION CONTEXT:
- Sentiment: ${analysis.sentiment}
- Intent: ${analysis.intent}
- Confidence: ${analysis.confidence}
- Interaction #: ${session.conversationHistory.length + 1}
- Current escalation score: ${session.escalationScore}/100`;

    // Add recent conversation context
    if (session.conversationHistory.length > 0) {
      const recentHistory = session.conversationHistory
        .slice(-4) // Last 4 exchanges
        .map(h => `${h.role}: ${h.content}`)
        .join('\n');
      
      prompt += `\n\nRECENT CONVERSATION:\n${recentHistory}`;
    }

    // Add pending actions context
    if (session.pendingActions.length > 0) {
      prompt += `\n\nPENDING ACTIONS: ${session.pendingActions.join(', ')}`;
    }

    // Add specific instructions based on analysis
    if (analysis.sentiment === 'negative') {
      prompt += '\n\nThe customer seems frustrated. Be extra empathetic and focus on resolution.';
    }

    if (analysis.intent === 'complaint') {
      prompt += '\n\nThis is a complaint. Acknowledge the issue, apologize, and focus on solutions.';
    }

    if (session.escalationScore > 60) {
      prompt += '\n\nEscalation score is high. Consider offering human agent assistance.';
    }

    prompt += '\n\nProvide a helpful, natural phone conversation response. Keep it brief and conversational.';

    return prompt;
  }

  async analyzeCustomerInput(text, session) {
    try {
      const analysisPrompt = `Analyze this customer input for sentiment, intent, and key information:

Customer said: "${text}"

Provide analysis in JSON format:
{
  "sentiment": "positive|neutral|negative",
  "intent": "question|complaint|request|compliment|escalation|other",
  "urgency": "low|medium|high",
  "topics": ["topic1", "topic2"],
  "emotionalState": "calm|frustrated|angry|happy|confused",
  "requiresAction": boolean,
  "escalationTriggers": ["trigger1", "trigger2"]
}`;

      const model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
      const result = await model.generateContent(analysisPrompt);
      const response = result.response.text();
      
      // Parse JSON response
      const analysis = JSON.parse(response);
      
      return {
        sentiment: analysis.sentiment || 'neutral',
        intent: analysis.intent || 'other',
        urgency: analysis.urgency || 'medium',
        topics: analysis.topics || [],
        emotionalState: analysis.emotionalState || 'calm',
        requiresAction: analysis.requiresAction || false,
        escalationTriggers: analysis.escalationTriggers || [],
        confidence: 0.8
      };

    } catch (error) {
      console.error('Error analyzing customer input:', error);
      
      // Fallback analysis
      return {
        sentiment: 'neutral',
        intent: 'other',
        urgency: 'medium',
        topics: [],
        emotionalState: 'calm',
        requiresAction: false,
        escalationTriggers: [],
        confidence: 0.3
      };
    }
  }

  async processAIResponse(aiResponse, session, analysis) {
    // Extract suggested actions from AI response
    const suggestedActions = this.extractSuggestedActions(aiResponse);
    
    // Calculate response confidence based on various factors
    const confidence = this.calculateResponseConfidence(aiResponse, session, analysis);
    
    // Clean and optimize response for voice
    const optimizedResponse = this.optimizeForVoice(aiResponse);

    return {
      text: optimizedResponse,
      confidence,
      suggestedActions,
      originalResponse: aiResponse
    };
  }

  updateSessionMetrics(session, analysis) {
    // Update escalation score
    if (analysis.sentiment === 'negative') {
      session.escalationScore += 15;
    } else if (analysis.sentiment === 'positive') {
      session.escalationScore = Math.max(0, session.escalationScore - 5);
    }

    if (analysis.escalationTriggers.length > 0) {
      session.escalationScore += analysis.escalationTriggers.length * 10;
    }

    if (analysis.urgency === 'high') {
      session.escalationScore += 10;
    }

    // Cap escalation score
    session.escalationScore = Math.min(100, session.escalationScore);

    // Update customer satisfaction score
    if (analysis.sentiment === 'positive') {
      session.customerSatisfactionScore = Math.min(10, session.customerSatisfactionScore + 1);
    } else if (analysis.sentiment === 'negative') {
      session.customerSatisfactionScore = Math.max(1, session.customerSatisfactionScore - 1);
    }

    // Track key topics
    analysis.topics.forEach(topic => {
      if (!session.keyTopics.includes(topic)) {
        session.keyTopics.push(topic);
      }
    });
  }

  checkEscalationTriggers(session, analysis) {
    const triggers = [];

    // High escalation score
    if (session.escalationScore > 70) {
      triggers.push('High escalation score');
    }

    // Multiple negative interactions
    const recentNegative = session.conversationHistory
      .slice(-3)
      .filter(h => h.role === 'customer' && h.sentiment === 'negative').length;
    
    if (recentNegative >= 2) {
      triggers.push('Multiple negative interactions');
    }

    // Specific escalation keywords
    const escalationKeywords = ['manager', 'supervisor', 'human', 'person', 'agent', 'cancel', 'refund'];
    const hasEscalationKeyword = escalationKeywords.some(keyword => 
      analysis.topics.some(topic => topic.toLowerCase().includes(keyword))
    );

    if (hasEscalationKeyword) {
      triggers.push('Escalation keywords detected');
    }

    // Long conversation without resolution
    if (session.conversationHistory.length > 10 && session.resolvedIssues.length === 0) {
      triggers.push('Long conversation without resolution');
    }

    return {
      shouldEscalate: triggers.length > 0,
      reason: triggers.join(', '),
      triggers
    };
  }

  extractSuggestedActions(aiResponse) {
    const actions = [];
    
    // Look for common action patterns in AI response
    if (aiResponse.toLowerCase().includes('transfer') || aiResponse.toLowerCase().includes('escalate')) {
      actions.push('escalate_to_agent');
    }
    
    if (aiResponse.toLowerCase().includes('follow up') || aiResponse.toLowerCase().includes('callback')) {
      actions.push('schedule_followup');
    }
    
    if (aiResponse.toLowerCase().includes('email') || aiResponse.toLowerCase().includes('send')) {
      actions.push('send_email');
    }

    return actions;
  }

  calculateResponseConfidence(aiResponse, session, analysis) {
    let confidence = 0.8; // Base confidence

    // Reduce confidence for uncertain language
    const uncertainWords = ['maybe', 'might', 'possibly', 'not sure', 'unclear'];
    const hasUncertainty = uncertainWords.some(word => 
      aiResponse.toLowerCase().includes(word)
    );
    
    if (hasUncertainty) {
      confidence -= 0.2;
    }

    // Increase confidence for specific, actionable responses
    if (aiResponse.length > 50 && aiResponse.includes('.')) {
      confidence += 0.1;
    }

    // Adjust based on conversation context
    if (session.escalationScore > 50) {
      confidence -= 0.1;
    }

    return Math.max(0.1, Math.min(1.0, confidence));
  }

  optimizeForVoice(text) {
    // Remove markdown and formatting
    let optimized = text.replace(/[*_`]/g, '');
    
    // Replace abbreviations with full words
    optimized = optimized.replace(/\bw\//g, 'with ');
    optimized = optimized.replace(/\be\.g\./g, 'for example');
    optimized = optimized.replace(/\bi\.e\./g, 'that is');
    
    // Ensure proper punctuation for speech
    optimized = optimized.replace(/([.!?])\s*$/, '$1');
    
    // Limit length for phone conversations
    if (optimized.length > 200) {
      const sentences = optimized.split('. ');
      optimized = sentences.slice(0, 2).join('. ') + '.';
    }

    return optimized;
  }

  async initializeWebSocket(callId, session) {
    try {
      // In production, this would connect to your WebSocket server
      // For now, we'll simulate WebSocket functionality
      this.wsConnections.set(callId, {
        connected: true,
        lastPing: Date.now()
      });
    } catch (error) {
      console.error('Error initializing WebSocket:', error);
    }
  }

  async sendRealtimeUpdate(callId, update) {
    try {
      const wsConnection = this.wsConnections.get(callId);
      if (wsConnection && wsConnection.connected) {
        // In production, send update via WebSocket
        console.log(`Realtime update for call ${callId}:`, update);
        
        // Store update for dashboard
        await supabase
          .from('realtime_call_updates')
          .insert({
            call_id: callId,
            update_type: update.type,
            data: update.data,
            timestamp: new Date().toISOString()
          });
      }
    } catch (error) {
      console.error('Error sending realtime update:', error);
    }
  }

  async logInteraction(callId, interactionData) {
    try {
      await supabase
        .from('call_interactions')
        .insert({
          call_id: callId,
          customer_input: interactionData.customerInput,
          ai_response: interactionData.aiResponse,
          confidence: interactionData.confidence,
          sentiment: interactionData.sentiment,
          intent: interactionData.intent,
          escalated: interactionData.escalated,
          timestamp: new Date().toISOString()
        });
    } catch (error) {
      console.error('Error logging interaction:', error);
    }
  }

  async endSession(callId) {
    const session = this.activeSessions.get(callId);
    if (!session) return;

    try {
      // Generate final session summary
      const summary = await this.generateSessionSummary(session);

      // Update call session with final metrics
      await supabase
        .from('call_sessions')
        .update({
          final_escalation_score: session.escalationScore,
          customer_satisfaction_score: session.customerSatisfactionScore,
          key_topics: session.keyTopics,
          resolved_issues: session.resolvedIssues,
          session_summary: summary.summary,
          ai_confidence_avg: summary.avgConfidence
        })
        .eq('call_id', callId);

      // Close WebSocket connection
      const wsConnection = this.wsConnections.get(callId);
      if (wsConnection) {
        wsConnection.connected = false;
        this.wsConnections.delete(callId);
      }

      // Clean up session
      this.activeSessions.delete(callId);

      return {
        success: true,
        summary,
        metrics: {
          escalationScore: session.escalationScore,
          satisfactionScore: session.customerSatisfactionScore,
          totalInteractions: session.conversationHistory.length,
          duration: Date.now() - session.startTime
        }
      };

    } catch (error) {
      console.error('Error ending Gemini session:', error);
      this.activeSessions.delete(callId);
      return { success: false, error: error.message };
    }
  }

  async generateSessionSummary(session) {
    try {
      const conversation = session.conversationHistory
        .map(h => `${h.role}: ${h.content}`)
        .join('\n');

      const summaryPrompt = `Summarize this customer service call conversation:

${conversation}

Provide a JSON summary:
{
  "summary": "Brief call summary",
  "outcome": "resolved|escalated|partial|callback_needed",
  "keyIssues": ["issue1", "issue2"],
  "resolutionProvided": "description",
  "customerSatisfaction": "positive|neutral|negative",
  "followUpRequired": boolean,
  "avgConfidence": number
}`;

      const model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
      const result = await model.generateContent(summaryPrompt);
      const response = result.response.text();
      
      return JSON.parse(response);

    } catch (error) {
      console.error('Error generating session summary:', error);
      
      return {
        summary: 'Call completed',
        outcome: 'completed',
        keyIssues: session.keyTopics,
        resolutionProvided: 'AI assistance provided',
        customerSatisfaction: session.customerSatisfactionScore > 6 ? 'positive' : 'neutral',
        followUpRequired: session.escalationScore > 50,
        avgConfidence: 0.7
      };
    }
  }

  // Real-time session monitoring
  getActiveSessionsStatus() {
    const sessions = Array.from(this.activeSessions.entries()).map(([callId, session]) => ({
      callId,
      tenantId: session.tenantId,
      customerId: session.customerId,
      duration: Date.now() - session.startTime,
      interactions: session.conversationHistory.length,
      escalationScore: session.escalationScore,
      satisfactionScore: session.customerSatisfactionScore,
      lastActivity: session.lastActivity,
      status: 'active'
    }));

    return {
      totalActiveSessions: sessions.length,
      sessions
    };
  }

  // Cleanup inactive sessions
  async cleanupInactiveSessions() {
    const now = Date.now();
    const timeout = 30 * 60 * 1000; // 30 minutes

    for (const [callId, session] of this.activeSessions.entries()) {
      if (now - session.lastActivity > timeout) {
        console.log(`Cleaning up inactive session: ${callId}`);
        await this.endSession(callId);
      }
    }
  }
}

module.exports = { GeminiRealtimeService };
