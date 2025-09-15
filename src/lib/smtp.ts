import nodemailer from 'nodemailer';

// Maddy SMTP configuration
const smtpConfig = {
  host: import.meta.env.VITE_SMTP_HOST || 'maddy',
  port: parseInt(import.meta.env.VITE_SMTP_PORT || '587'),
  secure: false, // Use STARTTLS
  auth: {
    user: import.meta.env.VITE_SMTP_USERNAME || 'noreply@fixidesk.help',
    pass: import.meta.env.VITE_SMTP_PASSWORD || 'fixidesk2024'
  },
  tls: {
    rejectUnauthorized: false // For development/self-signed certificates
  }
};

// Create transporter
const transporter = nodemailer.createTransporter(smtpConfig);

export interface EmailOptions {
  to: string;
  subject: string;
  text?: string;
  html?: string;
  from?: string;
}

export async function sendEmail(options: EmailOptions): Promise<boolean> {
  try {
    const mailOptions = {
      from: options.from || `${import.meta.env.VITE_SMTP_FROM_NAME || 'FixiDesk'} <${import.meta.env.VITE_SMTP_FROM_EMAIL || 'noreply@fixidesk.help'}>`,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent successfully:', info.messageId);
    return true;
  } catch (error) {
    console.error('Failed to send email:', error);
    return false;
  }
}

// Verify SMTP connection
export async function verifySmtpConnection(): Promise<boolean> {
  try {
    await transporter.verify();
    console.log('SMTP connection verified successfully');
    return true;
  } catch (error) {
    console.error('SMTP connection failed:', error);
    return false;
  }
}

export default { sendEmail, verifySmtpConnection };
