const axios = require('axios');
const { GoogleGenerativeAI } = require('@google/generative-ai');

class SocialMediaIntegration {
  constructor() {
    this.platforms = {
      facebook: {
        pageAccessToken: process.env.FACEBOOK_PAGE_ACCESS_TOKEN,
        verifyToken: process.env.FACEBOOK_VERIFY_TOKEN,
        appSecret: process.env.FACEBOOK_APP_SECRET,
        pageId: process.env.FACEBOOK_PAGE_ID
      },
      instagram: {
        accessToken: process.env.INSTAGRAM_ACCESS_TOKEN,
        businessAccountId: process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID
      },
      twitter: {
        bearerToken: process.env.TWITTER_BEARER_TOKEN,
        apiKey: process.env.TWITTER_API_KEY,
        apiSecret: process.env.TWITTER_API_SECRET,
        accessToken: process.env.TWITTER_ACCESS_TOKEN,
        accessTokenSecret: process.env.TWITTER_ACCESS_TOKEN_SECRET
      },
      whatsapp: {
        accessToken: process.env.WHATSAPP_ACCESS_TOKEN,
        phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
        businessAccountId: process.env.WHATSAPP_BUSINESS_ACCOUNT_ID,
        verifyToken: process.env.WHATSAPP_VERIFY_TOKEN,
        webhookSecret: process.env.WHATSAPP_WEBHOOK_SECRET
      }
    };

    // Initialize Gemini AI
    this.geminiAPI = process.env.GEMINI_API_KEY ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY) : null;
    this.geminiModel = this.geminiAPI ? this.geminiAPI.getGenerativeModel({ model: "gemini-pro" }) : null;

    console.log('🔗 Social Media Integration initialized');
  }

  // Facebook Messenger Integration
  async sendFacebookMessage(recipientId, message, messageType = 'text') {
    try {
      const { pageAccessToken } = this.platforms.facebook;
      if (!pageAccessToken) throw new Error('Facebook Page Access Token not configured');

      const messageData = {
        recipient: { id: recipientId },
        message: messageType === 'text' ? { text: message } : message,
        messaging_type: 'RESPONSE'
      };

      const response = await axios.post(
        `https://graph.facebook.com/v18.0/me/messages?access_token=${pageAccessToken}`,
        messageData
      );

      console.log('Facebook message sent:', response.data);
      return { success: true, data: response.data };
    } catch (error) {
      console.error('Facebook message error:', error.response?.data || error.message);
      return { success: false, error: error.message };
    }
  }

  // Instagram Direct Message Integration
  async sendInstagramMessage(recipientId, message) {
    try {
      const { accessToken, businessAccountId } = this.platforms.instagram;
      if (!accessToken) throw new Error('Instagram Access Token not configured');

      const messageData = {
        recipient: { id: recipientId },
        message: { text: message }
      };

      const response = await axios.post(
        `https://graph.facebook.com/v18.0/${businessAccountId}/messages?access_token=${accessToken}`,
        messageData
      );

      console.log('Instagram message sent:', response.data);
      return { success: true, data: response.data };
    } catch (error) {
      console.error('Instagram message error:', error.response?.data || error.message);
      return { success: false, error: error.message };
    }
  }

  // Twitter/X Direct Message Integration
  async sendTwitterMessage(recipientId, message) {
    try {
      const { bearerToken } = this.platforms.twitter;
      if (!bearerToken) throw new Error('Twitter Bearer Token not configured');

      const messageData = {
        event: {
          type: 'message_create',
          message_create: {
            target: { recipient_id: recipientId },
            message_data: { text: message }
          }
        }
      };

      const response = await axios.post(
        'https://api.twitter.com/1.1/direct_messages/events/new.json',
        messageData,
        {
          headers: {
            'Authorization': `Bearer ${bearerToken}`,
            'Content-Type': 'application/json'
          }
        }
      );

      console.log('Twitter DM sent:', response.data);
      return { success: true, data: response.data };
    } catch (error) {
      console.error('Twitter DM error:', error.response?.data || error.message);
      return { success: false, error: error.message };
    }
  }

  // WhatsApp Business API Integration
  async sendWhatsAppMessage(recipientId, message, messageType = 'text') {
    try {
      const { accessToken, phoneNumberId } = this.platforms.whatsapp;
      if (!accessToken || !phoneNumberId) {
        throw new Error('WhatsApp Access Token or Phone Number ID not configured');
      }

      let messageData;
      
      if (messageType === 'text') {
        messageData = {
          messaging_product: 'whatsapp',
          to: recipientId,
          type: 'text',
          text: { body: message }
        };
      } else if (messageType === 'template') {
        messageData = {
          messaging_product: 'whatsapp',
          to: recipientId,
          type: 'template',
          template: message // message should be template object
        };
      } else {
        messageData = {
          messaging_product: 'whatsapp',
          to: recipientId,
          ...message // For complex message types
        };
      }

      const response = await axios.post(
        `https://graph.facebook.com/v18.0/${phoneNumberId}/messages`,
        messageData,
        {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          }
        }
      );

      console.log('WhatsApp message sent:', response.data);
      return { success: true, data: response.data };
    } catch (error) {
      console.error('WhatsApp message error:', error.response?.data || error.message);
      return { success: false, error: error.message };
    }
  }

  // Send message to platform
  async sendMessage(platform, recipientId, message, messageType = 'text') {
    try {
      switch (platform) {
        case 'facebook':
          return await this.sendFacebookMessage(recipientId, message, messageType);
        case 'instagram':
          return await this.sendInstagramMessage(recipientId, message, messageType);
        case 'twitter':
          return await this.sendTwitterMessage(recipientId, message, messageType);
        case 'whatsapp':
          return await this.sendWhatsAppMessage(recipientId, message, messageType);
        default:
          throw new Error(`Unsupported platform: ${platform}`);
      }
    } catch (error) {
      console.error(`Error sending ${platform} message:`, error);
      throw error;
    }
  }

  // AI-Powered Response Generation with Gemini
  async generateAIResponse(userMessage, context = {}) {
    try {
      if (!this.geminiModel) {
        throw new Error('Gemini API not configured');
      }

      const systemPrompt = `You are a helpful customer service AI assistant for FixiDesk. 
      Your role is to:
      1. Provide helpful and accurate responses to customer queries
      2. Identify and escalate complaints appropriately
      3. Maintain a professional and friendly tone
      4. Offer solutions or direct customers to appropriate resources
      5. If unable to resolve an issue, politely escalate to human support

      Context: ${JSON.stringify(context)}
      
      Customer Message: "${userMessage}"
      
      Please provide a helpful response. If this appears to be a complaint, start your response with [COMPLAINT] so it can be logged appropriately.`;

      const result = await this.geminiModel.generateContent(systemPrompt);
      const response = result.response.text();

      // Check if this is a complaint
      const isComplaint = response.startsWith('[COMPLAINT]') || 
                         this.detectComplaint(userMessage);

      return {
        success: true,
        response: response.replace('[COMPLAINT]', '').trim(),
        isComplaint,
        confidence: this.calculateConfidence(userMessage, response)
      };
    } catch (error) {
      console.error('AI response generation error:', error);
      return {
        success: false,
        error: error.message,
        response: "I apologize, but I'm experiencing technical difficulties. Please contact our support team for assistance."
      };
    }
  }

  // Complaint Detection
  detectComplaint(message) {
    const complaintKeywords = [
      'complaint', 'complain', 'issue', 'problem', 'bug', 'error',
      'not working', 'broken', 'failed', 'disappointed', 'frustrated',
      'angry', 'upset', 'terrible', 'awful', 'worst', 'hate',
      'refund', 'cancel', 'unsubscribe', 'billing issue', 'charge',
      'unauthorized', 'fraud', 'scam', 'poor service', 'bad experience'
    ];

    const messageLower = message.toLowerCase();
    return complaintKeywords.some(keyword => messageLower.includes(keyword));
  }

  // Calculate response confidence
  calculateConfidence(userMessage, aiResponse) {
    // Simple confidence calculation based on message length and keywords
    const messageLength = userMessage.length;
    const responseLength = aiResponse.length;
    
    if (messageLength < 20) return 0.7; // Short messages are harder to understand
    if (responseLength < 50) return 0.6; // Short responses might be generic
    
    return 0.85; // Default confidence for well-formed responses
  }

  // Process incoming message from any platform
  async processIncomingMessage(platform, senderId, message, metadata = {}) {
    try {
      console.log(`Processing ${platform} message from ${senderId}: ${message}`);

      // Generate AI response
      const aiResult = await this.generateAIResponse(message, {
        platform,
        senderId,
        timestamp: new Date().toISOString(),
        ...metadata
      });

      if (!aiResult.success) {
        throw new Error(aiResult.error);
      }

      // Log complaint if detected
      if (aiResult.isComplaint) {
        await this.logComplaint({
          platform,
          senderId,
          originalMessage: message,
          aiResponse: aiResult.response,
          timestamp: new Date().toISOString(),
          confidence: aiResult.confidence,
          metadata
        });
      }

      // Send message to platform
      const sendResult = await this.sendMessage(platform, senderId, aiResult.response);

      // Log conversation
      await this.logConversation({
        platform,
        senderId,
        userMessage: message,
        aiResponse: aiResult.response,
        isComplaint: aiResult.isComplaint,
        confidence: aiResult.confidence,
        sendSuccess: sendResult.success,
        timestamp: new Date().toISOString()
      });

      return {
        success: true,
        platform,
        senderId,
        response: aiResult.response,
        isComplaint: aiResult.isComplaint,
        messageSent: sendResult.success
      };

    } catch (error) {
      console.error('Message processing error:', error);
      return {
        success: false,
        error: error.message,
        platform,
        senderId
      };
    }
  }

  // Log complaints to database/system
  async logComplaint(complaintData) {
    try {
      // In a real implementation, this would save to your database
      console.log('🚨 COMPLAINT LOGGED:', JSON.stringify(complaintData, null, 2));
      
      // You can integrate with your existing complaint system here
      // For example, create a ticket in your support system
      
      return { success: true, complaintId: `COMP_${Date.now()}` };
    } catch (error) {
      console.error('Complaint logging error:', error);
      return { success: false, error: error.message };
    }
  }

  // Log conversations
  async logConversation(conversationData) {
    try {
      // In a real implementation, this would save to your database
      console.log('💬 CONVERSATION LOGGED:', JSON.stringify(conversationData, null, 2));
      
      return { success: true, conversationId: `CONV_${Date.now()}` };
    } catch (error) {
      console.error('Conversation logging error:', error);
      return { success: false, error: error.message };
    }
  }

  // Get platform connection status
  getPlatformStatus() {
    return {
      facebook: {
        connected: !!this.platforms.facebook.pageAccessToken,
        configured: !!(this.platforms.facebook.pageAccessToken && this.platforms.facebook.verifyToken)
      },
      instagram: {
        connected: !!this.platforms.instagram.accessToken,
        configured: !!(this.platforms.instagram.accessToken && this.platforms.instagram.businessAccountId)
      },
      twitter: {
        connected: !!this.platforms.twitter.bearerToken,
        configured: !!(this.platforms.twitter.bearerToken && this.platforms.twitter.apiKey)
      },
      whatsapp: {
        connected: !!this.platforms.whatsapp.accessToken,
        configured: !!(this.platforms.whatsapp.accessToken && this.platforms.whatsapp.phoneNumberId)
      },
      ai: {
        connected: !!this.geminiModel,
        configured: !!process.env.GEMINI_API_KEY
      }
    };
  }

  // Verify webhook for Facebook
  verifyFacebookWebhook(mode, token, challenge) {
    const verifyToken = this.platforms.facebook.verifyToken;
    
    if (mode === 'subscribe' && token === verifyToken) {
      console.log('Facebook webhook verified');
      return challenge;
    } else {
      console.error('Facebook webhook verification failed');
      return null;
    }
  }

  // Verify webhook for WhatsApp
  verifyWhatsAppWebhook(mode, token, challenge) {
    const verifyToken = this.platforms.whatsapp.verifyToken;
    
    if (mode === 'subscribe' && token === verifyToken) {
      console.log('WhatsApp webhook verified');
      return challenge;
    } else {
      console.error('WhatsApp webhook verification failed');
      return null;
    }
  }
}

module.exports = new SocialMediaIntegration();
