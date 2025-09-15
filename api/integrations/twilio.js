const twilio = require('twilio');
const encryption = require('../utils/encryption');

class TwilioService {
  constructor() {
    this.accountSid = process.env.TWILIO_ACCOUNT_SID;
    this.authToken = process.env.TWILIO_AUTH_TOKEN;
    this.phoneNumber = process.env.TWILIO_PHONE_NUMBER;
    this.webhookUrl = process.env.TWILIO_WEBHOOK_URL;
    
    if (this.accountSid && this.authToken) {
      this.client = twilio(this.accountSid, this.authToken);
      console.log('✅ Twilio client initialized');
    } else {
      console.warn('⚠️ Twilio credentials not configured');
    }
  }

  // Send SMS message
  async sendSMS(to, message, options = {}) {
    try {
      if (!this.client) {
        throw new Error('Twilio client not initialized');
      }

      const messageOptions = {
        body: message,
        from: this.phoneNumber,
        to: to,
        ...options
      };

      const result = await this.client.messages.create(messageOptions);
      
      console.log(`SMS sent successfully: ${result.sid}`);
      return {
        success: true,
        sid: result.sid,
        status: result.status,
        to: result.to,
        from: result.from
      };
    } catch (error) {
      console.error('Twilio SMS error:', error);
      return {
        success: false,
        error: error.message,
        code: error.code
      };
    }
  }

  // Make voice call
  async makeCall(to, twimlUrl, options = {}) {
    try {
      if (!this.client) {
        throw new Error('Twilio client not initialized');
      }

      const callOptions = {
        url: twimlUrl,
        to: to,
        from: this.phoneNumber,
        ...options
      };

      const call = await this.client.calls.create(callOptions);
      
      console.log(`Call initiated successfully: ${call.sid}`);
      return {
        success: true,
        sid: call.sid,
        status: call.status,
        to: call.to,
        from: call.from
      };
    } catch (error) {
      console.error('Twilio call error:', error);
      return {
        success: false,
        error: error.message,
        code: error.code
      };
    }
  }

  // Send WhatsApp message
  async sendWhatsApp(to, message, options = {}) {
    try {
      if (!this.client) {
        throw new Error('Twilio client not initialized');
      }

      // Ensure WhatsApp number format
      const whatsappTo = to.startsWith('whatsapp:') ? to : `whatsapp:${to}`;
      const whatsappFrom = `whatsapp:${this.phoneNumber}`;

      const messageOptions = {
        body: message,
        from: whatsappFrom,
        to: whatsappTo,
        ...options
      };

      const result = await this.client.messages.create(messageOptions);
      
      console.log(`WhatsApp message sent successfully: ${result.sid}`);
      return {
        success: true,
        sid: result.sid,
        status: result.status,
        to: result.to,
        from: result.from
      };
    } catch (error) {
      console.error('Twilio WhatsApp error:', error);
      return {
        success: false,
        error: error.message,
        code: error.code
      };
    }
  }

  // Verify phone number
  async verifyPhoneNumber(phoneNumber, channel = 'sms') {
    try {
      if (!this.client) {
        throw new Error('Twilio client not initialized');
      }

      const verification = await this.client.verify.v2
        .services(process.env.TWILIO_VERIFY_SERVICE_SID)
        .verifications
        .create({
          to: phoneNumber,
          channel: channel
        });

      console.log(`Verification sent: ${verification.sid}`);
      return {
        success: true,
        sid: verification.sid,
        status: verification.status,
        to: verification.to,
        channel: verification.channel
      };
    } catch (error) {
      console.error('Twilio verification error:', error);
      return {
        success: false,
        error: error.message,
        code: error.code
      };
    }
  }

  // Check verification code
  async checkVerificationCode(phoneNumber, code) {
    try {
      if (!this.client) {
        throw new Error('Twilio client not initialized');
      }

      const verificationCheck = await this.client.verify.v2
        .services(process.env.TWILIO_VERIFY_SERVICE_SID)
        .verificationChecks
        .create({
          to: phoneNumber,
          code: code
        });

      console.log(`Verification check: ${verificationCheck.status}`);
      return {
        success: verificationCheck.status === 'approved',
        status: verificationCheck.status,
        to: verificationCheck.to
      };
    } catch (error) {
      console.error('Twilio verification check error:', error);
      return {
        success: false,
        error: error.message,
        code: error.code
      };
    }
  }

  // Get account information
  async getAccountInfo() {
    try {
      if (!this.client) {
        throw new Error('Twilio client not initialized');
      }

      const account = await this.client.api.accounts(this.accountSid).fetch();
      
      return {
        success: true,
        accountSid: account.sid,
        friendlyName: account.friendlyName,
        status: account.status,
        type: account.type
      };
    } catch (error) {
      console.error('Twilio account info error:', error);
      return {
        success: false,
        error: error.message,
        code: error.code
      };
    }
  }

  // Generate TwiML for voice calls
  generateTwiML(message, options = {}) {
    const twiml = new twilio.twiml.VoiceResponse();
    
    if (options.gather) {
      const gather = twiml.gather({
        numDigits: options.numDigits || 1,
        action: options.action || '/api/twilio/gather',
        method: 'POST'
      });
      gather.say(message, { voice: options.voice || 'alice' });
    } else {
      twiml.say(message, { voice: options.voice || 'alice' });
    }

    if (options.redirect) {
      twiml.redirect(options.redirect);
    }

    return twiml.toString();
  }

  // Validate webhook signature
  validateWebhook(signature, url, params) {
    try {
      return twilio.validateRequest(this.authToken, signature, url, params);
    } catch (error) {
      console.error('Webhook validation error:', error);
      return false;
    }
  }
}

module.exports = new TwilioService();
