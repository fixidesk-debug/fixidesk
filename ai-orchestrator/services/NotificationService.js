const axios = require('axios');
const { supabase } = require('../lib/database');

class NotificationService {
  constructor() {
    this.channels = {
      email: true,
      sms: true,
      slack: false,
      webhook: true
    };
  }

  async sendNotification(notification) {
    try {
      const { type, recipient, message, priority = 'normal', metadata = {} } = notification;
      
      // Log notification to database
      await this.logNotification(notification);
      
      // Send via appropriate channels based on type and priority
      const results = [];
      
      if (type === 'escalation' || priority === 'high') {
        // Send via multiple channels for high priority
        if (this.channels.email) {
          results.push(await this.sendEmail(recipient, message, metadata));
        }
        if (this.channels.sms) {
          results.push(await this.sendSMS(recipient, message, metadata));
        }
      } else {
        // Send via email for normal priority
        if (this.channels.email) {
          results.push(await this.sendEmail(recipient, message, metadata));
        }
      }
      
      if (this.channels.webhook && metadata.webhookUrl) {
        results.push(await this.sendWebhook(metadata.webhookUrl, notification));
      }
      
      return {
        success: true,
        results,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('Notification service error:', error);
      return {
        success: false,
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  async sendEmail(recipient, message, metadata = {}) {
    try {
      // Mock email sending - replace with actual email service
      console.log(`Email notification sent to ${recipient}: ${message}`);
      
      return {
        channel: 'email',
        recipient,
        success: true,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('Email notification error:', error);
      return {
        channel: 'email',
        recipient,
        success: false,
        error: error.message
      };
    }
  }

  async sendSMS(recipient, message, metadata = {}) {
    try {
      // Mock SMS sending - replace with actual SMS service (Twilio, etc.)
      console.log(`SMS notification sent to ${recipient}: ${message}`);
      
      return {
        channel: 'sms',
        recipient,
        success: true,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('SMS notification error:', error);
      return {
        channel: 'sms',
        recipient,
        success: false,
        error: error.message
      };
    }
  }

  async sendWebhook(webhookUrl, notification) {
    try {
      const response = await axios.post(webhookUrl, {
        ...notification,
        timestamp: new Date().toISOString()
      }, {
        timeout: 5000,
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      return {
        channel: 'webhook',
        url: webhookUrl,
        success: true,
        statusCode: response.status,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('Webhook notification error:', error);
      return {
        channel: 'webhook',
        url: webhookUrl,
        success: false,
        error: error.message
      };
    }
  }

  async logNotification(notification) {
    try {
      const { data, error } = await supabase
        .from('notifications')
        .insert([{
          type: notification.type,
          recipient: notification.recipient,
          message: notification.message,
          priority: notification.priority || 'normal',
          metadata: notification.metadata || {},
          status: 'sent',
          created_at: new Date().toISOString()
        }]);

      if (error) {
        console.error('Failed to log notification:', error);
      }
      
      return { success: !error, data };
    } catch (error) {
      console.error('Notification logging error:', error);
      return { success: false, error: error.message };
    }
  }

  async getNotificationHistory(filters = {}) {
    try {
      let query = supabase.from('notifications').select('*');
      
      if (filters.type) {
        query = query.eq('type', filters.type);
      }
      
      if (filters.recipient) {
        query = query.eq('recipient', filters.recipient);
      }
      
      if (filters.priority) {
        query = query.eq('priority', filters.priority);
      }
      
      if (filters.startDate) {
        query = query.gte('created_at', filters.startDate);
      }
      
      if (filters.endDate) {
        query = query.lte('created_at', filters.endDate);
      }
      
      query = query.order('created_at', { ascending: false }).limit(100);
      
      const { data, error } = await query;
      
      if (error) {
        throw error;
      }
      
      return {
        success: true,
        notifications: data || [],
        total: data?.length || 0
      };
    } catch (error) {
      console.error('Get notification history error:', error);
      return {
        success: false,
        error: error.message,
        notifications: [],
        total: 0
      };
    }
  }

  async updateChannelSettings(channels) {
    try {
      this.channels = { ...this.channels, ...channels };
      return {
        success: true,
        channels: this.channels
      };
    } catch (error) {
      console.error('Update channel settings error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = { NotificationService };
