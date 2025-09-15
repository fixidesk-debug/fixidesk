const nodemailer = require('nodemailer');

class MailcowSMTP {
  constructor() {
    this.transporter = nodemailer.createTransporter({
      host: process.env.SMTP_HOST || 'localhost',
      port: process.env.SMTP_PORT || 1025,
      secure: false,
      auth: {
        user: process.env.SMTP_USER || 'noreply@fixidesk.help',
        pass: process.env.SMTP_PASSWORD || 'FixiDesk2024!'
      }
    });
  }

  async sendEmail({ to, templateKey, data, priority = 'normal' }) {
    try {
      const result = await this.transporter.sendMail({
        from: process.env.SMTP_FROM || 'noreply@fixidesk.help',
        to: to,
        subject: `FixiDesk - ${templateKey}`,
        html: `<p>Email template: ${templateKey}</p><pre>${JSON.stringify(data, null, 2)}</pre>`,
        priority: priority
      });

      return { messageId: result.messageId };
    } catch (error) {
      throw new Error(`Failed to send email: ${error.message}`);
    }
  }

  async healthCheck() {
    try {
      await this.transporter.verify();
      return { status: 'healthy', timestamp: new Date().toISOString() };
    } catch (error) {
      throw new Error(`SMTP health check failed: ${error.message}`);
    }
  }
}

const mailcowSMTP = new MailcowSMTP();

module.exports = { mailcowSMTP };