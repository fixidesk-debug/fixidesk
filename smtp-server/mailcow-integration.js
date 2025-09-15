const nodemailer = require('nodemailer');
const { Pool } = require('pg');
const Redis = require('redis');
const winston = require('winston');
const fs = require('fs').promises;
const path = require('path');

// Initialize services
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const redis = Redis.createClient({ url: process.env.REDIS_URL });

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'smtp-mailcow' },
  transports: [
    new winston.transports.File({ filename: 'logs/smtp.log' }),
    new winston.transports.Console()
  ]
});

// SMTP Configuration
const SMTP_CONFIG = {
  host: process.env.SMTP_HOST || 'smtp-server',
  port: parseInt(process.env.SMTP_PORT) || 587,
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER || 'noreply@fixidesk.help',
    pass: process.env.SMTP_PASS || 'FixiDesk2024!'
  },
  tls: {
    rejectUnauthorized: false // Allow self-signed certificates in development
  }
};

// Email templates configuration
const EMAIL_TEMPLATES = {
  welcome: {
    subject: 'Welcome to FixiDesk - Your Account is Ready!',
    template: 'welcome.html'
  },
  passwordReset: {
    subject: 'Reset Your FixiDesk Password',
    template: 'password-reset.html'
  },
  ticketCreated: {
    subject: 'New Support Ticket Created - #{ticketId}',
    template: 'ticket-created.html'
  },
  ticketUpdated: {
    subject: 'Ticket Update - #{ticketId}',
    template: 'ticket-updated.html'
  },
  ticketResolved: {
    subject: 'Ticket Resolved - #{ticketId}',
    template: 'ticket-resolved.html'
  },
  twoFactorEnabled: {
    subject: 'Two-Factor Authentication Enabled',
    template: '2fa-enabled.html'
  },
  securityAlert: {
    subject: 'Security Alert - Unusual Activity Detected',
    template: 'security-alert.html'
  },
  systemAlert: {
    subject: 'FixiDesk System Alert - {alertType}',
    template: 'system-alert.html'
  },
  campaignEmail: {
    subject: '{campaignSubject}',
    template: 'campaign.html'
  }
};

// Create SMTP transporter
class MailcowSMTP {
  constructor() {
    this.transporter = null;
    this.templates = new Map();
    this.init();
  }

  async init() {
    try {
      // Create transporter
      this.transporter = nodemailer.createTransporter(SMTP_CONFIG);
      
      // Verify connection
      await this.transporter.verify();
      logger.info('Mailcow SMTP connection verified successfully');
      
      // Load email templates
      await this.loadTemplates();
      
    } catch (error) {
      logger.error('Failed to initialize Mailcow SMTP:', error);
      throw error;
    }
  }

  async loadTemplates() {
    try {
      const templatesDir = path.join(__dirname, 'templates');
      
      for (const [templateKey, config] of Object.entries(EMAIL_TEMPLATES)) {
        const templatePath = path.join(templatesDir, config.template);
        
        try {
          const templateContent = await fs.readFile(templatePath, 'utf8');
          this.templates.set(templateKey, {
            subject: config.subject,
            html: templateContent
          });
        } catch (error) {
          logger.warn(`Template not found: ${config.template}, using default`);
          this.templates.set(templateKey, {
            subject: config.subject,
            html: this.getDefaultTemplate(templateKey)
          });
        }
      }
      
      logger.info(`Loaded ${this.templates.size} email templates`);
    } catch (error) {
      logger.error('Failed to load email templates:', error);
    }
  }

  getDefaultTemplate(templateKey) {
    const defaultTemplates = {
      welcome: `
        <h2>Welcome to FixiDesk!</h2>
        <p>Your account has been created successfully.</p>
        <p>You can now log in and start using our support platform.</p>
      `,
      passwordReset: `
        <h2>Password Reset Request</h2>
        <p>Click the link below to reset your password:</p>
        <a href="{{resetLink}}">Reset Password</a>
        <p>This link will expire in 1 hour.</p>
      `,
      ticketCreated: `
        <h2>New Support Ticket Created</h2>
        <p>Ticket ID: {{ticketId}}</p>
        <p>Subject: {{subject}}</p>
        <p>Priority: {{priority}}</p>
        <p>We'll respond to your ticket as soon as possible.</p>
      `,
      ticketUpdated: `
        <h2>Ticket Update</h2>
        <p>Your ticket #{{ticketId}} has been updated.</p>
        <p>Status: {{status}}</p>
        <p>Latest response: {{latestResponse}}</p>
      `,
      ticketResolved: `
        <h2>Ticket Resolved</h2>
        <p>Your ticket #{{ticketId}} has been resolved.</p>
        <p>Resolution: {{resolution}}</p>
        <p>Please rate your experience with our support.</p>
      `,
      twoFactorEnabled: `
        <h2>Two-Factor Authentication Enabled</h2>
        <p>2FA has been successfully enabled for your account.</p>
        <p>Your account is now more secure.</p>
      `,
      securityAlert: `
        <h2>Security Alert</h2>
        <p>Unusual activity detected on your account:</p>
        <p>{{alertDetails}}</p>
        <p>If this wasn't you, please contact support immediately.</p>
      `,
      systemAlert: `
        <h2>System Alert</h2>
        <p>Alert Type: {{alertType}}</p>
        <p>Message: {{message}}</p>
        <p>Time: {{timestamp}}</p>
      `,
      campaignEmail: `
        <h2>{{campaignTitle}}</h2>
        <div>{{campaignContent}}</div>
      `
    };

    return defaultTemplates[templateKey] || '<p>{{message}}</p>';
  }

  async sendEmail(options) {
    try {
      const {
        to,
        templateKey,
        data = {},
        attachments = [],
        priority = 'normal'
      } = options;

      if (!this.transporter) {
        throw new Error('SMTP transporter not initialized');
      }

      const template = this.templates.get(templateKey);
      if (!template) {
        throw new Error(`Template not found: ${templateKey}`);
      }

      // Replace template variables
      let subject = template.subject;
      let html = template.html;

      for (const [key, value] of Object.entries(data)) {
        const regex = new RegExp(`{{${key}}}`, 'g');
        subject = subject.replace(regex, value);
        html = html.replace(regex, value);
      }

      // Email options
      const mailOptions = {
        from: `"FixiDesk Support" <${SMTP_CONFIG.auth.user}>`,
        to: Array.isArray(to) ? to.join(', ') : to,
        subject,
        html,
        attachments,
        priority: priority === 'high' ? 'high' : 'normal',
        headers: {
          'X-Mailer': 'FixiDesk v2.0',
          'X-Priority': priority === 'high' ? '1' : '3'
        }
      };

      // Send email
      const result = await this.transporter.sendMail(mailOptions);
      
      // Log successful send
      await this.logEmailSent({
        to: mailOptions.to,
        subject: mailOptions.subject,
        templateKey,
        messageId: result.messageId,
        status: 'sent'
      });

      logger.info(`Email sent successfully: ${result.messageId}`);
      return result;

    } catch (error) {
      logger.error('Failed to send email:', error);
      
      // Log failed send
      await this.logEmailSent({
        to: options.to,
        templateKey: options.templateKey,
        status: 'failed',
        error: error.message
      });

      throw error;
    }
  }

  async logEmailSent(emailData) {
    try {
      await pool.query(
        `INSERT INTO email_logs (recipient, subject, template_key, message_id, status, error_message, sent_at)
         VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
        [
          emailData.to,
          emailData.subject,
          emailData.templateKey,
          emailData.messageId,
          emailData.status,
          emailData.error || null
        ]
      );
    } catch (error) {
      logger.error('Failed to log email:', error);
    }
  }

  // Specific email methods
  async sendWelcomeEmail(userEmail, userData) {
    return this.sendEmail({
      to: userEmail,
      templateKey: 'welcome',
      data: {
        name: userData.name,
        email: userData.email,
        loginUrl: `${process.env.FRONTEND_URL}/login`
      }
    });
  }

  async sendPasswordResetEmail(userEmail, resetToken) {
    return this.sendEmail({
      to: userEmail,
      templateKey: 'passwordReset',
      data: {
        resetLink: `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`,
        expiryTime: '1 hour'
      },
      priority: 'high'
    });
  }

  async sendTicketNotification(ticketData, type = 'created') {
    const templateMap = {
      created: 'ticketCreated',
      updated: 'ticketUpdated',
      resolved: 'ticketResolved'
    };

    return this.sendEmail({
      to: ticketData.customerEmail,
      templateKey: templateMap[type],
      data: {
        ticketId: ticketData.id,
        subject: ticketData.subject,
        priority: ticketData.priority,
        status: ticketData.status,
        latestResponse: ticketData.latestResponse,
        resolution: ticketData.resolution,
        customerName: ticketData.customerName
      }
    });
  }

  async send2FAEnabledEmail(userEmail, userName) {
    return this.sendEmail({
      to: userEmail,
      templateKey: 'twoFactorEnabled',
      data: {
        name: userName,
        timestamp: new Date().toISOString()
      }
    });
  }

  async sendSecurityAlert(userEmail, alertData) {
    return this.sendEmail({
      to: userEmail,
      templateKey: 'securityAlert',
      data: {
        alertDetails: alertData.details,
        ipAddress: alertData.ipAddress,
        timestamp: alertData.timestamp,
        location: alertData.location
      },
      priority: 'high'
    });
  }

  async sendSystemAlert(adminEmails, alertData) {
    return this.sendEmail({
      to: adminEmails,
      templateKey: 'systemAlert',
      data: {
        alertType: alertData.type,
        message: alertData.message,
        severity: alertData.severity,
        timestamp: alertData.timestamp,
        hostname: alertData.hostname
      },
      priority: 'high'
    });
  }

  async sendCampaignEmail(recipients, campaignData) {
    const results = [];
    
    for (const recipient of recipients) {
      try {
        const result = await this.sendEmail({
          to: recipient.email,
          templateKey: 'campaignEmail',
          data: {
            campaignTitle: campaignData.title,
            campaignContent: campaignData.content,
            recipientName: recipient.name,
            unsubscribeLink: `${process.env.FRONTEND_URL}/unsubscribe?token=${recipient.unsubscribeToken}`
          }
        });
        
        results.push({ email: recipient.email, status: 'sent', messageId: result.messageId });
      } catch (error) {
        results.push({ email: recipient.email, status: 'failed', error: error.message });
      }
    }
    
    return results;
  }

  // Bulk email sending with rate limiting
  async sendBulkEmails(emails, options = {}) {
    const { 
      rateLimit = 10, // emails per second
      batchSize = 50 
    } = options;
    
    const results = [];
    const delay = 1000 / rateLimit; // delay between emails
    
    for (let i = 0; i < emails.length; i += batchSize) {
      const batch = emails.slice(i, i + batchSize);
      
      for (const email of batch) {
        try {
          const result = await this.sendEmail(email);
          results.push({ ...email, status: 'sent', messageId: result.messageId });
          
          // Rate limiting delay
          if (i + batch.indexOf(email) < emails.length - 1) {
            await new Promise(resolve => setTimeout(resolve, delay));
          }
        } catch (error) {
          results.push({ ...email, status: 'failed', error: error.message });
        }
      }
      
      logger.info(`Processed batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(emails.length / batchSize)}`);
    }
    
    return results;
  }

  // Email queue processing
  async processEmailQueue() {
    try {
      const queuedEmails = await redis.lRange('email_queue', 0, 9); // Process 10 at a time
      
      if (queuedEmails.length === 0) {
        return;
      }
      
      for (const emailData of queuedEmails) {
        try {
          const email = JSON.parse(emailData);
          await this.sendEmail(email);
          
          // Remove from queue
          await redis.lRem('email_queue', 1, emailData);
          
        } catch (error) {
          logger.error('Failed to process queued email:', error);
          
          // Move to failed queue
          await redis.lPush('email_failed_queue', emailData);
          await redis.lRem('email_queue', 1, emailData);
        }
      }
      
      logger.info(`Processed ${queuedEmails.length} queued emails`);
      
    } catch (error) {
      logger.error('Email queue processing error:', error);
    }
  }

  // Health check
  async healthCheck() {
    try {
      await this.transporter.verify();
      return { status: 'healthy', timestamp: new Date().toISOString() };
    } catch (error) {
      return { 
        status: 'unhealthy', 
        error: error.message, 
        timestamp: new Date().toISOString() 
      };
    }
  }
}

// Initialize SMTP service
const mailcowSMTP = new MailcowSMTP();

// Start email queue processor
setInterval(() => {
  mailcowSMTP.processEmailQueue();
}, 30000); // Process queue every 30 seconds

module.exports = {
  mailcowSMTP,
  MailcowSMTP
};
