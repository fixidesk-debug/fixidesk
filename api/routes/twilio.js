const express = require('express');
const twilioService = require('../integrations/twilio');
const { validateToken, auditLog, authRateLimit } = require('../middleware/auth');
const rateLimit = require('express-rate-limit');

const router = express.Router();

// Rate limiting for Twilio endpoints
const twilioRateLimit = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 10, // Limit each IP to 10 requests per minute
  message: {
    error: 'Too many Twilio requests, please try again later.',
    code: 'TWILIO_RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
  trustProxy: true
});

// Send SMS endpoint
router.post('/sms', validateToken, twilioRateLimit, auditLog('TWILIO_SMS'), async (req, res) => {
  try {
    const { to, message, options = {} } = req.body;

    if (!to || !message) {
      return res.status(400).json({
        error: 'Phone number and message are required',
        code: 'MISSING_REQUIRED_FIELDS'
      });
    }

    // Validate phone number format
    const phoneRegex = /^\+?[1-9]\d{1,14}$/;
    if (!phoneRegex.test(to.replace(/\s+/g, ''))) {
      return res.status(400).json({
        error: 'Invalid phone number format',
        code: 'INVALID_PHONE_NUMBER'
      });
    }

    const result = await twilioService.sendSMS(to, message, options);

    if (result.success) {
      res.json({
        message: 'SMS sent successfully',
        sid: result.sid,
        status: result.status,
        to: result.to
      });
    } else {
      res.status(500).json({
        error: 'Failed to send SMS',
        details: result.error,
        code: result.code || 'SMS_SEND_FAILED'
      });
    }
  } catch (error) {
    console.error('SMS endpoint error:', error);
    res.status(500).json({
      error: 'Internal server error',
      code: 'SMS_ENDPOINT_ERROR'
    });
  }
});

// Make voice call endpoint
router.post('/call', validateToken, twilioRateLimit, auditLog('TWILIO_CALL'), async (req, res) => {
  try {
    const { to, twimlUrl, options = {} } = req.body;

    if (!to || !twimlUrl) {
      return res.status(400).json({
        error: 'Phone number and TwiML URL are required',
        code: 'MISSING_REQUIRED_FIELDS'
      });
    }

    const result = await twilioService.makeCall(to, twimlUrl, options);

    if (result.success) {
      res.json({
        message: 'Call initiated successfully',
        sid: result.sid,
        status: result.status,
        to: result.to
      });
    } else {
      res.status(500).json({
        error: 'Failed to initiate call',
        details: result.error,
        code: result.code || 'CALL_INITIATE_FAILED'
      });
    }
  } catch (error) {
    console.error('Call endpoint error:', error);
    res.status(500).json({
      error: 'Internal server error',
      code: 'CALL_ENDPOINT_ERROR'
    });
  }
});

// Send WhatsApp message endpoint
router.post('/whatsapp', validateToken, twilioRateLimit, auditLog('TWILIO_WHATSAPP'), async (req, res) => {
  try {
    const { to, message, options = {} } = req.body;

    if (!to || !message) {
      return res.status(400).json({
        error: 'Phone number and message are required',
        code: 'MISSING_REQUIRED_FIELDS'
      });
    }

    const result = await twilioService.sendWhatsApp(to, message, options);

    if (result.success) {
      res.json({
        message: 'WhatsApp message sent successfully',
        sid: result.sid,
        status: result.status,
        to: result.to
      });
    } else {
      res.status(500).json({
        error: 'Failed to send WhatsApp message',
        details: result.error,
        code: result.code || 'WHATSAPP_SEND_FAILED'
      });
    }
  } catch (error) {
    console.error('WhatsApp endpoint error:', error);
    res.status(500).json({
      error: 'Internal server error',
      code: 'WHATSAPP_ENDPOINT_ERROR'
    });
  }
});

// Phone verification endpoint
router.post('/verify', authRateLimit, auditLog('TWILIO_VERIFY'), async (req, res) => {
  try {
    const { phoneNumber, channel = 'sms' } = req.body;

    if (!phoneNumber) {
      return res.status(400).json({
        error: 'Phone number is required',
        code: 'MISSING_PHONE_NUMBER'
      });
    }

    const result = await twilioService.verifyPhoneNumber(phoneNumber, channel);

    if (result.success) {
      res.json({
        message: 'Verification code sent successfully',
        sid: result.sid,
        status: result.status,
        channel: result.channel
      });
    } else {
      res.status(500).json({
        error: 'Failed to send verification code',
        details: result.error,
        code: result.code || 'VERIFICATION_SEND_FAILED'
      });
    }
  } catch (error) {
    console.error('Verification endpoint error:', error);
    res.status(500).json({
      error: 'Internal server error',
      code: 'VERIFICATION_ENDPOINT_ERROR'
    });
  }
});

// Verify code endpoint
router.post('/verify/check', authRateLimit, auditLog('TWILIO_VERIFY_CHECK'), async (req, res) => {
  try {
    const { phoneNumber, code } = req.body;

    if (!phoneNumber || !code) {
      return res.status(400).json({
        error: 'Phone number and verification code are required',
        code: 'MISSING_REQUIRED_FIELDS'
      });
    }

    const result = await twilioService.checkVerificationCode(phoneNumber, code);

    if (result.success) {
      res.json({
        message: 'Phone number verified successfully',
        status: result.status,
        verified: true
      });
    } else {
      res.status(400).json({
        error: 'Invalid verification code',
        status: result.status,
        verified: false,
        code: 'INVALID_VERIFICATION_CODE'
      });
    }
  } catch (error) {
    console.error('Verification check endpoint error:', error);
    res.status(500).json({
      error: 'Internal server error',
      code: 'VERIFICATION_CHECK_ERROR'
    });
  }
});

// Generate TwiML endpoint
router.post('/twiml', validateToken, auditLog('TWILIO_TWIML'), (req, res) => {
  try {
    const { message, options = {} } = req.body;

    if (!message) {
      return res.status(400).json({
        error: 'Message is required',
        code: 'MISSING_MESSAGE'
      });
    }

    const twiml = twilioService.generateTwiML(message, options);

    res.set('Content-Type', 'text/xml');
    res.send(twiml);
  } catch (error) {
    console.error('TwiML generation error:', error);
    res.status(500).json({
      error: 'Failed to generate TwiML',
      code: 'TWIML_GENERATION_ERROR'
    });
  }
});

// Webhook endpoint for Twilio callbacks
router.post('/webhook', (req, res) => {
  try {
    const signature = req.headers['x-twilio-signature'];
    const url = `${req.protocol}://${req.get('host')}${req.originalUrl}`;
    
    // Validate webhook signature
    const isValid = twilioService.validateWebhook(signature, url, req.body);
    
    if (!isValid) {
      console.warn('Invalid Twilio webhook signature');
      return res.status(403).json({
        error: 'Invalid webhook signature',
        code: 'INVALID_WEBHOOK_SIGNATURE'
      });
    }

    // Process webhook data
    const { MessageSid, MessageStatus, From, To, Body } = req.body;
    
    console.log('Twilio webhook received:', {
      sid: MessageSid,
      status: MessageStatus,
      from: From,
      to: To,
      body: Body
    });

    // Here you can add custom logic to handle different webhook events
    // For example, update message status in database, trigger notifications, etc.

    res.status(200).send('OK');
  } catch (error) {
    console.error('Webhook processing error:', error);
    res.status(500).json({
      error: 'Webhook processing failed',
      code: 'WEBHOOK_PROCESSING_ERROR'
    });
  }
});

// Get account info endpoint (admin only)
router.get('/account', validateToken, auditLog('TWILIO_ACCOUNT_INFO'), async (req, res) => {
  try {
    const result = await twilioService.getAccountInfo();

    if (result.success) {
      res.json({
        account: {
          sid: result.accountSid,
          friendlyName: result.friendlyName,
          status: result.status,
          type: result.type
        }
      });
    } else {
      res.status(500).json({
        error: 'Failed to get account information',
        details: result.error,
        code: result.code || 'ACCOUNT_INFO_FAILED'
      });
    }
  } catch (error) {
    console.error('Account info endpoint error:', error);
    res.status(500).json({
      error: 'Internal server error',
      code: 'ACCOUNT_INFO_ERROR'
    });
  }
});

module.exports = router;
