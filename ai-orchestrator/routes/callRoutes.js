const express = require('express');
const { TwilioCallService } = require('../services/TwilioCallService');
const { GeminiRealtimeService } = require('../services/GeminiRealtimeService');
const router = express.Router();

// Initialize services conditionally
let twilioService = null;
let geminiService = null;

try {
  twilioService = new TwilioCallService();
  geminiService = new GeminiRealtimeService();
} catch (error) {
  console.warn('Voice calling services initialization failed:', error.message);
}

// Twilio webhook routes for inbound calls
router.post('/twilio/inbound', async (req, res) => {
  if (!twilioService) {
    return res.status(503).json({ error: 'Voice calling service not available' });
  }
  await twilioService.handleInboundCall(req, res);
});

// Process speech input from Twilio
router.post('/twilio/process-speech/:callId', async (req, res) => {
  if (!twilioService) {
    return res.status(503).json({ error: 'Voice calling service not available' });
  }
  await twilioService.processSpeechInput(req, res);
});

// Handle call escalation
router.post('/twilio/escalate/:callId', async (req, res) => {
  if (!twilioService) {
    return res.status(503).json({ error: 'Voice calling service not available' });
  }
  await twilioService.escalateCall(req, res);
});

// Handle voicemail recording
router.post('/twilio/voicemail/:callId', async (req, res) => {
  if (!twilioService) {
    return res.status(503).json({ error: 'Voice calling service not available' });
  }
  await twilioService.handleVoicemail(req, res);
});

// Outbound call webhook
router.post('/twilio/outbound-call/:tenantId/:customerId', async (req, res) => {
  if (!twilioService) {
    return res.status(503).json({ error: 'Voice calling service not available' });
  }
  await twilioService.handleOutboundCall(req, res);
});

// Call status updates
router.post('/twilio/call-status', async (req, res) => {
  if (!twilioService) {
    return res.status(503).json({ error: 'Voice calling service not available' });
  }
  await twilioService.handleCallStatus(req, res);
});

// API routes for call management

// Make outbound call
router.post('/api/calls/outbound', async (req, res) => {
  if (!twilioService) {
    return res.status(503).json({ error: 'Voice calling service not available' });
  }
  try {
    const result = await twilioService.makeOutboundCall(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Start outbound campaign
router.post('/api/calls/campaign', async (req, res) => {
  if (!twilioService) {
    return res.status(503).json({ error: 'Voice calling service not available' });
  }
  try {
    const result = await twilioService.startOutboundCampaign(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get active calls status
router.get('/api/calls/active', (req, res) => {
  try {
    const twilioStatus = twilioService ? twilioService.activeCalls : new Map();
    const geminiStatus = geminiService ? geminiService.getActiveSessionsStatus() : {};
    
    res.json({
      twilio: {
        totalActiveCalls: twilioStatus.size,
        calls: Array.from(twilioStatus.entries()).map(([id, call]) => ({
          callId: id,
          ...call
        }))
      },
      gemini: geminiStatus
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get call analytics
router.get('/api/calls/analytics/:tenantId', async (req, res) => {
  try {
    const { tenantId } = req.params;
    const { timeRange = '30d' } = req.query;
    
    const analytics = await twilioService.callHandler.getCallAnalytics(tenantId, timeRange);
    res.json(analytics);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Manual call escalation
router.post('/api/calls/:callId/escalate', async (req, res) => {
  try {
    const { callId } = req.params;
    const { reason } = req.body;
    
    const result = await twilioService.callHandler.handleCallEscalation(callId, { reason });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// End call session
router.post('/api/calls/:callId/end', async (req, res) => {
  try {
    const { callId } = req.params;
    const { reason = 'completed' } = req.body;
    
    const result = await twilioService.callHandler.endCall(callId, reason);
    await geminiService.endSession(callId);
    
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get call session details
router.get('/api/calls/:callId', async (req, res) => {
  try {
    const { callId } = req.params;
    
    const twilioCall = twilioService.activeCalls.get(callId);
    const geminiSession = geminiService.activeSessions.get(callId);
    
    if (!twilioCall && !geminiSession) {
      return res.status(404).json({ error: 'Call session not found' });
    }
    
    res.json({
      callId,
      twilio: twilioCall || null,
      gemini: geminiSession ? {
        escalationScore: geminiSession.escalationScore,
        satisfactionScore: geminiSession.customerSatisfactionScore,
        interactionCount: geminiSession.conversationHistory.length,
        keyTopics: geminiSession.keyTopics,
        duration: Date.now() - geminiSession.startTime
      } : null
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// WebSocket endpoint for real-time call monitoring
router.ws('/ws/calls/:callId', (ws, req) => {
  const { callId } = req.params;
  
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      
      if (data.type === 'subscribe') {
        // Subscribe to call updates
        ws.callId = callId;
        ws.send(JSON.stringify({
          type: 'subscribed',
          callId: callId,
          timestamp: Date.now()
        }));
      }
    } catch (error) {
      ws.send(JSON.stringify({
        type: 'error',
        error: error.message
      }));
    }
  });
  
  ws.on('close', () => {
    // Cleanup subscription
    console.log(`WebSocket closed for call ${callId}`);
  });
});

// Health check
router.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    services: {
      twilio: !!process.env.TWILIO_ACCOUNT_SID,
      gemini: !!process.env.GEMINI_API_KEY
    },
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
