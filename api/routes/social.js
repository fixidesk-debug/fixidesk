const express = require('express');
const socialMedia = require('../integrations/social-media');
const { validateToken, requireRole, auditLog, authRateLimit } = require('../middleware/auth');
const rateLimit = require('express-rate-limit');

const router = express.Router();

// Rate limiting for social media endpoints
const socialRateLimit = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 20, // Limit each IP to 20 requests per minute
  message: {
    error: 'Too many social media requests, please try again later.',
    code: 'SOCIAL_RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
  trustProxy: true
});

// Get platform connection status
router.get('/status', validateToken, auditLog('SOCIAL_STATUS'), (req, res) => {
  try {
    const status = socialMedia.getPlatformStatus();
    res.json({
      message: 'Social media platform status retrieved',
      platforms: status
    });
  } catch (error) {
    console.error('Social status error:', error);
    res.status(500).json({
      error: 'Failed to get platform status',
      code: 'SOCIAL_STATUS_ERROR'
    });
  }
});

// Facebook webhook verification and handling
router.get('/webhook/facebook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  const result = socialMedia.verifyFacebookWebhook(mode, token, challenge);
  
  if (result) {
    res.status(200).send(challenge);
  } else {
    res.status(403).send('Forbidden');
  }
});

// WhatsApp webhook verification and handling
router.get('/webhook/whatsapp', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  const result = socialMedia.verifyWhatsAppWebhook(mode, token, challenge);
  
  if (result) {
    res.status(200).send(challenge);
  } else {
    res.status(403).send('Forbidden');
  }
});

// Facebook Messenger webhook handler
router.post('/facebook/webhook', socialRateLimit, auditLog('FACEBOOK_WEBHOOK'), async (req, res) => {
  try {
    const body = req.body;

    if (body.object === 'page') {
      // Process each messaging event
      for (const entry of body.entry) {
        if (entry.messaging) {
          for (const event of entry.messaging) {
            if (event.message && event.message.text) {
              const senderId = event.sender.id;
              const message = event.message.text;
              const timestamp = event.timestamp;

              // Process the message with AI
              const result = await socialMedia.processIncomingMessage(
                'facebook',
                senderId,
                message,
                { timestamp, messageId: event.message.mid }
              );

              console.log('Facebook message processed:', result);
            }
          }
        }
      }
    }

    res.status(200).send('EVENT_RECEIVED');
  } catch (error) {
    console.error('Facebook webhook processing error:', error);
    res.status(500).json({
      error: 'Webhook processing failed',
      code: 'FACEBOOK_WEBHOOK_PROCESSING_ERROR'
    });
  }
});

// Instagram webhook handler
router.post('/instagram/webhook', socialRateLimit, auditLog('INSTAGRAM_WEBHOOK'), async (req, res) => {
  try {
    const body = req.body;

    if (body.object === 'instagram') {
      for (const entry of body.entry) {
        if (entry.messaging) {
          for (const event of entry.messaging) {
            if (event.message && event.message.text) {
              const senderId = event.sender.id;
              const message = event.message.text;
              const timestamp = event.timestamp;

              const result = await socialMedia.processIncomingMessage(
                'instagram',
                senderId,
                message,
                { timestamp, messageId: event.message.mid }
              );

              console.log('Instagram message processed:', result);
            }
          }
        }
      }
    }

    res.status(200).send('EVENT_RECEIVED');
  } catch (error) {
    console.error('Instagram webhook processing error:', error);
    res.status(500).json({
      error: 'Instagram webhook processing failed',
      code: 'INSTAGRAM_WEBHOOK_PROCESSING_ERROR'
    });
  }
});

// WhatsApp webhook handler
router.post('/webhook/whatsapp', socialRateLimit, auditLog('WHATSAPP_WEBHOOK'), async (req, res) => {
  try {
    const body = req.body;

    if (body.entry) {
      for (const entry of body.entry) {
        if (entry.changes) {
          for (const change of entry.changes) {
            if (change.field === 'messages' && change.value.messages) {
              for (const message of change.value.messages) {
                const senderId = message.from;
                const messageText = message.text?.body;
                const timestamp = message.timestamp;

                if (messageText) {
                  const result = await socialMedia.processIncomingMessage(
                    'whatsapp',
                    senderId,
                    messageText,
                    { timestamp, messageId: message.id }
                  );

                  console.log('WhatsApp message processed:', result);
                }
              }
            }
          }
        }
      }
    }

    res.status(200).send('EVENT_RECEIVED');
  } catch (error) {
    console.error('WhatsApp webhook processing error:', error);
    res.status(500).json({
      error: 'WhatsApp webhook processing failed',
      code: 'WHATSAPP_WEBHOOK_PROCESSING_ERROR'
    });
  }
});

// Twitter webhook handler
router.post('/twitter/webhook', socialRateLimit, auditLog('TWITTER_WEBHOOK'), async (req, res) => {
  try {
    const body = req.body;

    if (body.direct_message_events) {
      for (const event of body.direct_message_events) {
        if (event.type === 'message_create' && !event.message_create.sender_id.includes('bot')) {
          const senderId = event.message_create.sender_id;
          const message = event.message_create.message_data.text;
          const timestamp = event.created_timestamp;

          const result = await socialMedia.processIncomingMessage(
            'twitter',
            senderId,
            message,
            { timestamp, messageId: event.id }
          );

          console.log('Twitter DM processed:', result);
        }
      }
    }

    res.status(200).send('EVENT_RECEIVED');
  } catch (error) {
    console.error('Twitter webhook processing error:', error);
    res.status(500).json({
      error: 'Twitter webhook processing failed',
      code: 'TWITTER_WEBHOOK_PROCESSING_ERROR'
    });
  }
});

// Manual message sending endpoint
router.post('/send', validateToken, socialRateLimit, auditLog('SOCIAL_SEND_MESSAGE'), async (req, res) => {
  try {
    const { platform, recipientId, message, messageType = 'text' } = req.body;

    if (!platform || !recipientId || !message) {
      return res.status(400).json({
        error: 'Missing required fields: platform, recipientId, message',
        code: 'MISSING_FIELDS'
      });
    }

    if (!['facebook', 'instagram', 'twitter', 'whatsapp'].includes(platform)) {
      return res.status(400).json({
        error: 'Unsupported platform. Supported: facebook, instagram, twitter, whatsapp',
        code: 'UNSUPPORTED_PLATFORM'
      });
    }

    let result;
    switch (platform) {
      case 'facebook':
        result = await socialMedia.sendFacebookMessage(recipientId, message, messageType);
        break;
      case 'instagram':
        result = await socialMedia.sendInstagramMessage(recipientId, message);
        break;
      case 'twitter':
        result = await socialMedia.sendTwitterDM(recipientId, message);
        break;
      case 'whatsapp':
        result = await socialMedia.sendWhatsAppMessage(recipientId, message);
        break;
      default:
        return res.status(400).json({
          error: 'Unsupported platform',
          code: 'UNSUPPORTED_PLATFORM',
          supportedPlatforms: ['facebook', 'instagram', 'twitter']
        });
    }

    if (result.success) {
      res.json({
        message: 'Message sent successfully',
        platform,
        recipientId,
        data: result.data
      });
    } else {
      res.status(500).json({
        error: 'Failed to send message',
        platform,
        details: result.error,
        code: 'MESSAGE_SEND_FAILED'
      });
    }
  } catch (error) {
    console.error('Manual message send error:', error);
    res.status(500).json({
      error: 'Internal server error',
      code: 'SOCIAL_SEND_ERROR'
    });
  }
});

// AI chat endpoint for testing
router.post('/chat', validateToken, socialRateLimit, auditLog('SOCIAL_AI_CHAT'), async (req, res) => {
  try {
    const { message, context = {} } = req.body;

    if (!message) {
      return res.status(400).json({
        error: 'Message is required',
        code: 'MISSING_MESSAGE'
      });
    }

    const result = await socialMedia.generateAIResponse(message, {
      ...context,
      userId: req.user.id,
      userEmail: req.user.email,
      timestamp: new Date().toISOString()
    });

    if (result.success) {
      // Log complaint if detected
      if (result.isComplaint) {
        await socialMedia.logComplaint({
          platform: 'web_chat',
          senderId: req.user.id,
          originalMessage: message,
          aiResponse: result.response,
          timestamp: new Date().toISOString(),
          confidence: result.confidence,
          metadata: { userEmail: req.user.email, ...context }
        });
      }

      res.json({
        message: 'AI response generated',
        response: result.response,
        isComplaint: result.isComplaint,
        confidence: result.confidence
      });
    } else {
      res.status(500).json({
        error: 'Failed to generate AI response',
        details: result.error,
        code: 'AI_RESPONSE_FAILED'
      });
    }
  } catch (error) {
    console.error('AI chat error:', error);
    res.status(500).json({
      error: 'Internal server error',
      code: 'AI_CHAT_ERROR'
    });
  }
});

// Get complaints (admin only)
router.get('/complaints', validateToken, requireRole(['admin', 'super_admin']), auditLog('GET_COMPLAINTS'), async (req, res) => {
  try {
    const { page = 1, limit = 50, platform, status } = req.query;
    
    // In a real implementation, this would query your database
    // For now, return a mock response
    res.json({
      message: 'Complaints retrieved successfully',
      complaints: [],
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: 0,
        pages: 0
      },
      filters: {
        platform: platform || 'all',
        status: status || 'all'
      }
    });
  } catch (error) {
    console.error('Get complaints error:', error);
    res.status(500).json({
      error: 'Failed to retrieve complaints',
      code: 'GET_COMPLAINTS_ERROR'
    });
  }
});

// Update complaint status (admin only)
router.put('/complaints/:complaintId', validateToken, requireRole(['admin', 'super_admin']), auditLog('UPDATE_COMPLAINT'), async (req, res) => {
  try {
    const { complaintId } = req.params;
    const { status, assignedTo, notes } = req.body;

    if (!status) {
      return res.status(400).json({
        error: 'Status is required',
        code: 'MISSING_STATUS'
      });
    }

    // In a real implementation, this would update your database
    console.log(`Updating complaint ${complaintId}:`, { status, assignedTo, notes });

    res.json({
      message: 'Complaint updated successfully',
      complaintId,
      status,
      assignedTo,
      notes,
      updatedBy: req.user.email,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Update complaint error:', error);
    res.status(500).json({
      error: 'Failed to update complaint',
      code: 'UPDATE_COMPLAINT_ERROR'
    });
  }
});

// Get conversation history
router.get('/conversations/:platform/:senderId', validateToken, auditLog('GET_CONVERSATION'), async (req, res) => {
  try {
    const { platform, senderId } = req.params;
    const { limit = 50, offset = 0 } = req.query;

    // In a real implementation, this would query your database
    res.json({
      message: 'Conversation history retrieved',
      platform,
      senderId,
      conversations: [],
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: 0
      }
    });
  } catch (error) {
    console.error('Get conversation error:', error);
    res.status(500).json({
      error: 'Failed to retrieve conversation history',
      code: 'GET_CONVERSATION_ERROR'
    });
  }
});

module.exports = router;
