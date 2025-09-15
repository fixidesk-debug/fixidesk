const twilio = require('twilio');
const { CallHandlingService } = require('./CallHandlingService');
const { GeminiRealtimeService } = require('./GeminiRealtimeService');
const { supabase } = require('../lib/database');

class TwilioCallService {
  constructor() {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    
    // Only initialize Twilio if credentials are properly configured
    if (accountSid && authToken && accountSid.startsWith('AC') && authToken.length > 10) {
      this.client = twilio(accountSid, authToken);
      this.enabled = true;
    } else {
      console.warn('Twilio credentials not configured - voice calling disabled');
      this.client = null;
      this.enabled = false;
    }
    
    this.callHandler = new CallHandlingService();
    this.geminiRealtime = new GeminiRealtimeService();
    this.activeCalls = new Map();
    this.webhookUrl = process.env.TWILIO_WEBHOOK_URL || 'https://api.fixidesk.com/twilio';
  }

  // Inbound call handling
  async handleInboundCall(req, res) {
    if (!this.enabled) {
      return res.status(503).json({ error: 'Voice calling service not available' });
    }
    
    const { CallSid, From, To, CallStatus } = req.body;
    
    try {
      // Extract tenant from phone number or subdomain
      const tenantId = await this.getTenantFromPhoneNumber(To);
      
      if (!tenantId) {
        return this.sendTwiMLResponse(res, 'Sorry, this number is not configured for service.');
      }

      // Initialize call session
      const callData = {
        callId: CallSid,
        phoneNumber: From,
        tenantId: tenantId,
        callerId: From,
        timestamp: new Date().toISOString()
      };

      const callSession = await this.callHandler.handleInboundCall(callData);
      
      if (callSession.success) {
        // Store active call
        this.activeCalls.set(CallSid, {
          ...callSession,
          tenantId,
          status: 'active',
          startTime: Date.now()
        });

        // Start Gemini Realtime session
        const realtimeSession = await this.geminiRealtime.startSession(CallSid, {
          tenantId,
          customerId: callSession.customerData?.id,
          context: callSession.customerData
        });

        // Create TwiML response with gather for speech input
        const twiml = new twilio.twiml.VoiceResponse();
        
        // Play greeting
        twiml.say({
          voice: 'Polly.Joanna',
          language: 'en-US'
        }, callSession.greeting);

        // Set up continuous speech recognition
        const gather = twiml.gather({
          input: 'speech',
          action: `${this.webhookUrl}/process-speech/${CallSid}`,
          method: 'POST',
          speechTimeout: 'auto',
          enhanced: true,
          speechModel: 'phone_call'
        });

        gather.say('How can I help you today?');

        // Fallback if no speech detected
        twiml.say('I didn\'t hear anything. Let me transfer you to an agent.');
        twiml.redirect(`${this.webhookUrl}/escalate/${CallSid}`);

        return res.type('text/xml').send(twiml.toString());
      } else {
        return this.sendTwiMLResponse(res, callSession.fallbackGreeting);
      }

    } catch (error) {
      console.error('Error handling inbound call:', error);
      return this.sendTwiMLResponse(res, 'I apologize for the technical difficulty. Please hold while I connect you to an agent.');
    }
  }

  // Process speech input from Twilio
  async processSpeechInput(req, res) {
    const { CallSid } = req.params;
    const { SpeechResult, Confidence } = req.body;

    try {
      const callSession = this.activeCalls.get(CallSid);
      if (!callSession) {
        return this.sendTwiMLResponse(res, 'Call session not found. Please hold for an agent.');
      }

      // Process with Gemini Realtime API
      const aiResponse = await this.geminiRealtime.processInput(CallSid, {
        text: SpeechResult,
        confidence: parseFloat(Confidence),
        timestamp: Date.now()
      });

      const twiml = new twilio.twiml.VoiceResponse();

      if (aiResponse.success) {
        // Speak AI response
        twiml.say({
          voice: this.getOptimalVoice(callSession.customerData),
          language: 'en-US'
        }, aiResponse.response);

        // Check if escalation is needed
        if (aiResponse.escalated) {
          twiml.redirect(`${this.webhookUrl}/escalate/${CallSid}`);
        } else {
          // Continue listening for more input
          const gather = twiml.gather({
            input: 'speech',
            action: `${this.webhookUrl}/process-speech/${CallSid}`,
            method: 'POST',
            speechTimeout: 'auto',
            enhanced: true,
            speechModel: 'phone_call'
          });

          gather.pause({ length: 1 });
        }
      } else {
        // Handle AI processing error
        twiml.say('I apologize, but I\'m having trouble understanding. Let me connect you with a human agent.');
        twiml.redirect(`${this.webhookUrl}/escalate/${CallSid}`);
      }

      return res.type('text/xml').send(twiml.toString());

    } catch (error) {
      console.error('Error processing speech input:', error);
      return this.sendTwiMLResponse(res, 'Let me transfer you to an agent who can better assist you.');
    }
  }

  // Handle call escalation to human agents
  async escalateCall(req, res) {
    const { CallSid } = req.params;

    try {
      const callSession = this.activeCalls.get(CallSid);
      if (!callSession) {
        return this.sendTwiMLResponse(res, 'Connecting you to our support team.');
      }

      const escalationResult = await this.callHandler.handleCallEscalation(CallSid, {
        reason: 'Customer request or AI limitation'
      });

      const twiml = new twilio.twiml.VoiceResponse();

      if (escalationResult.transferred && escalationResult.agent) {
        // Transfer to available agent
        twiml.say(`${escalationResult.message}`);
        
        // Dial agent's phone number
        const dial = twiml.dial({
          callerId: callSession.phoneNumber,
          timeout: 30
        });
        dial.number(escalationResult.agent.phone_number);

        // If agent doesn't answer, go to voicemail
        twiml.say('The agent is not available. Please leave a message after the beep.');
        twiml.record({
          action: `${this.webhookUrl}/voicemail/${CallSid}`,
          method: 'POST',
          maxLength: 120,
          finishOnKey: '#'
        });

      } else if (escalationResult.callbackScheduled) {
        twiml.say(escalationResult.message);
        twiml.hangup();
      } else {
        // No agents available
        twiml.say('All our agents are currently busy. Please leave a message and we\'ll call you back within one hour.');
        twiml.record({
          action: `${this.webhookUrl}/voicemail/${CallSid}`,
          method: 'POST',
          maxLength: 120,
          finishOnKey: '#'
        });
      }

      return res.type('text/xml').send(twiml.toString());

    } catch (error) {
      console.error('Error escalating call:', error);
      return this.sendTwiMLResponse(res, 'Please hold while we connect you to our support team.');
    }
  }

  // Handle voicemail recording
  async handleVoicemail(req, res) {
    const { CallSid } = req.params;
    const { RecordingUrl, RecordingDuration } = req.body;

    try {
      const callSession = this.activeCalls.get(CallSid);
      
      // Save voicemail to database
      await supabase
        .from('voicemails')
        .insert({
          call_id: CallSid,
          tenant_id: callSession?.tenantId,
          customer_phone: callSession?.phoneNumber,
          recording_url: RecordingUrl,
          duration: parseInt(RecordingDuration),
          status: 'new',
          created_at: new Date().toISOString()
        });

      // Notify agents about new voicemail
      await this.notifyAgentsOfVoicemail(callSession?.tenantId, {
        callId: CallSid,
        customerPhone: callSession?.phoneNumber,
        duration: RecordingDuration
      });

      const twiml = new twilio.twiml.VoiceResponse();
      twiml.say('Thank you for your message. We will call you back as soon as possible. Goodbye.');
      twiml.hangup();

      return res.type('text/xml').send(twiml.toString());

    } catch (error) {
      console.error('Error handling voicemail:', error);
      const twiml = new twilio.twiml.VoiceResponse();
      twiml.say('Thank you. Goodbye.');
      twiml.hangup();
      return res.type('text/xml').send(twiml.toString());
    }
  }

  // Outbound call functionality
  async makeOutboundCall(callData) {
    if (!this.enabled) {
      throw new Error('Twilio service not available - voice calling disabled');
    }
    const {
      tenantId,
      customerPhone,
      customerId,
      purpose = 'follow_up',
      priority = 'medium',
      scheduledTime = null
    } = callData;

    try {
      // Get tenant's Twilio phone number
      const { data: tenantSettings } = await supabase
        .from('tenants')
        .select('twilio_phone_number, ai_settings')
        .eq('id', tenantId)
        .single();

      if (!tenantSettings?.twilio_phone_number) {
        throw new Error('No Twilio phone number configured for tenant');
      }

      // Prepare customer context for AI
      const customerContext = await this.prepareCustomerContext(customerId, tenantId);

      // Generate personalized opening message
      const openingMessage = await this.generateOutboundMessage(customerContext, purpose);

      // Make the call
      const call = await this.client.calls.create({
        to: customerPhone,
        from: tenantSettings.twilio_phone_number,
        url: `${this.webhookUrl}/outbound-call/${tenantId}/${customerId}`,
        method: 'POST',
        statusCallback: `${this.webhookUrl}/call-status`,
        statusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed'],
        statusCallbackMethod: 'POST'
      });

      // Store outbound call session
      this.activeCalls.set(call.sid, {
        callId: call.sid,
        tenantId,
        customerId,
        customerPhone,
        purpose,
        priority,
        status: 'initiated',
        startTime: Date.now(),
        outbound: true,
        openingMessage: openingMessage.text,
        context: customerContext
      });

      // Log outbound call attempt
      await supabase
        .from('call_sessions')
        .insert({
          call_id: call.sid,
          tenant_id: tenantId,
          customer_id: customerId,
          phone_number: customerPhone,
          status: 'initiated',
          started_at: new Date().toISOString(),
          channel: 'phone',
          ai_handled: true,
          call_type: 'outbound',
          purpose: purpose
        });

      return {
        success: true,
        callId: call.sid,
        status: call.status,
        message: 'Outbound call initiated successfully'
      };

    } catch (error) {
      console.error('Error making outbound call:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Handle outbound call connection
  async handleOutboundCall(req, res) {
    const { tenantId, customerId } = req.params;
    const { CallSid, CallStatus } = req.body;

    try {
      const callSession = this.activeCalls.get(CallSid);
      if (!callSession) {
        return this.sendTwiMLResponse(res, 'Hello, this is an automated call from your service provider.');
      }

      // Start Gemini Realtime session for outbound call
      const realtimeSession = await this.geminiRealtime.startSession(CallSid, {
        tenantId,
        customerId,
        context: callSession.context,
        outbound: true,
        purpose: callSession.purpose
      });

      const twiml = new twilio.twiml.VoiceResponse();

      // Speak opening message
      twiml.say({
        voice: 'Polly.Joanna',
        language: 'en-US'
      }, callSession.openingMessage);

      // Wait for customer response
      const gather = twiml.gather({
        input: 'speech',
        action: `${this.webhookUrl}/process-speech/${CallSid}`,
        method: 'POST',
        speechTimeout: 'auto',
        enhanced: true,
        speechModel: 'phone_call'
      });

      gather.pause({ length: 2 });

      // If no response, leave a message
      twiml.say('If you\'re there, please say something. Otherwise, I\'ll leave you a quick message.');
      twiml.pause({ length: 3 });
      twiml.say('We wanted to follow up with you. Please call us back when convenient. Thank you.');
      twiml.hangup();

      return res.type('text/xml').send(twiml.toString());

    } catch (error) {
      console.error('Error handling outbound call:', error);
      return this.sendTwiMLResponse(res, 'Hello, this is a follow-up call. Please call us back when convenient.');
    }
  }

  // Call status tracking
  async handleCallStatus(req, res) {
    const { CallSid, CallStatus, CallDuration } = req.body;

    try {
      const callSession = this.activeCalls.get(CallSid);
      
      // Update call session in database
      await supabase
        .from('call_sessions')
        .update({
          status: CallStatus,
          duration: CallDuration ? parseInt(CallDuration) * 1000 : null,
          ended_at: ['completed', 'failed', 'busy', 'no-answer'].includes(CallStatus) 
            ? new Date().toISOString() 
            : null
        })
        .eq('call_id', CallSid);

      // Handle call completion
      if (['completed', 'failed', 'busy', 'no-answer'].includes(CallStatus)) {
        await this.handleCallCompletion(CallSid, CallStatus);
      }

      res.status(200).send('OK');

    } catch (error) {
      console.error('Error handling call status:', error);
      res.status(200).send('OK'); // Always respond OK to Twilio
    }
  }

  // Utility methods
  async getTenantFromPhoneNumber(phoneNumber) {
    const { data: tenant } = await supabase
      .from('tenants')
      .select('id')
      .eq('twilio_phone_number', phoneNumber)
      .single();

    return tenant?.id;
  }

  async prepareCustomerContext(customerId, tenantId) {
    if (!customerId) return null;

    const { data: customer } = await supabase
      .from('customers')
      .select(`
        *,
        recent_interactions:customer_interactions(*)
      `)
      .eq('id', customerId)
      .eq('tenant_id', tenantId)
      .single();

    return customer;
  }

  async generateOutboundMessage(customerContext, purpose) {
    const messages = {
      follow_up: `Hello ${customerContext?.name || 'there'}, this is your AI assistant from FixiDesk. I'm calling to follow up on your recent interaction with us. Do you have a moment to chat?`,
      appointment_reminder: `Hello ${customerContext?.name || 'there'}, this is a friendly reminder about your upcoming appointment. Are you still able to make it?`,
      survey: `Hello ${customerContext?.name || 'there'}, I'm calling to get your feedback on our recent service. Do you have a minute for a quick survey?`,
      support_check: `Hello ${customerContext?.name || 'there'}, I'm calling to check if the issue we helped you with was resolved to your satisfaction.`
    };

    return {
      text: messages[purpose] || messages.follow_up,
      context: { purpose, customerName: customerContext?.name }
    };
  }

  getOptimalVoice(customerData) {
    if (customerData?.tier === 'premium') {
      return 'Polly.Matthew'; // Premium voice
    }
    return 'Polly.Joanna'; // Standard professional voice
  }

  async handleCallCompletion(callId, status) {
    const callSession = this.activeCalls.get(callId);
    if (!callSession) return;

    try {
      // End Gemini Realtime session
      await this.geminiRealtime.endSession(callId);

      // Generate call summary
      const summary = await this.callHandler.endCall(callId, status);

      // Clean up active call
      this.activeCalls.delete(callId);

      // Schedule follow-up if needed
      if (summary.followUpRequired) {
        await this.scheduleFollowUpCall(callSession, summary);
      }

    } catch (error) {
      console.error('Error handling call completion:', error);
    }
  }

  async scheduleFollowUpCall(callSession, summary) {
    const followUpTime = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours later

    await supabase
      .from('scheduled_calls')
      .insert({
        tenant_id: callSession.tenantId,
        customer_id: callSession.customerId,
        phone_number: callSession.customerPhone,
        scheduled_for: followUpTime.toISOString(),
        purpose: 'follow_up',
        context: summary,
        status: 'scheduled'
      });
  }

  async notifyAgentsOfVoicemail(tenantId, voicemailData) {
    // Notify available agents about new voicemail
    await supabase
      .from('agent_notifications')
      .insert({
        tenant_id: tenantId,
        type: 'voicemail',
        title: 'New Voicemail',
        message: `New voicemail from ${voicemailData.customerPhone}`,
        priority: 'medium',
        data: voicemailData,
        created_at: new Date().toISOString()
      });
  }

  sendTwiMLResponse(res, message) {
    const twiml = new twilio.twiml.VoiceResponse();
    twiml.say({ voice: 'Polly.Joanna' }, message);
    twiml.hangup();
    return res.type('text/xml').send(twiml.toString());
  }

  // Bulk outbound calling for campaigns
  async startOutboundCampaign(campaignData) {
    if (!this.enabled) {
      throw new Error('Twilio service not available - voice calling disabled');
    }
    const { tenantId, customerList, purpose, message, scheduleTime } = campaignData;

    const results = [];

    for (const customer of customerList) {
      try {
        const result = await this.makeOutboundCall({
          tenantId,
          customerPhone: customer.phone,
          customerId: customer.id,
          purpose,
          scheduledTime: scheduleTime
        });

        results.push({
          customerId: customer.id,
          phone: customer.phone,
          ...result
        });

        // Rate limiting - wait between calls
        await new Promise(resolve => setTimeout(resolve, 2000));

      } catch (error) {
        results.push({
          customerId: customer.id,
          phone: customer.phone,
          success: false,
          error: error.message
        });
      }
    }

    return {
      campaignId: `campaign_${Date.now()}`,
      totalCalls: customerList.length,
      successful: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length,
      results
    };
  }
}

module.exports = { TwilioCallService };
