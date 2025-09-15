const { SMTPServer } = require('smtp-server');
const express = require('express');
const fs = require('fs');
const path = require('path');

// Simple SMTP server configuration
const config = {
  smtp: {
    port: process.env.SMTP_PORT || 587,
    host: process.env.SMTP_HOST || '0.0.0.0'
  },
  auth: {
    users: {
      'noreply@fixidesk.help': 'fixidesk2024',
      'info@fixidesk.help': 'fixidesk2024',
      'support@fixidesk.help': 'fixidesk2024'
    }
  },
  health: {
    port: process.env.HEALTH_PORT || 3587
  }
};

// Statistics
const stats = {
  emailsReceived: 0,
  emailsProcessed: 0,
  emailsFailed: 0,
  connectionsActive: 0,
  uptime: Date.now()
};

// Logger
const logger = {
  info: (msg, meta) => console.log(`[INFO] ${new Date().toISOString()} ${msg}`, meta || ''),
  error: (msg, meta) => console.error(`[ERROR] ${new Date().toISOString()} ${msg}`, meta || ''),
  warn: (msg, meta) => console.warn(`[WARN] ${new Date().toISOString()} ${msg}`, meta || '')
};

// Create SMTP server
const server = new SMTPServer({
  banner: 'FixiDesk SMTP Server',
  authOptional: false,
  
  onAuth(auth, session, callback) {
    stats.connectionsActive++;
    
    const { username, password } = auth;
    
    if (config.auth.users[username] && config.auth.users[username] === password) {
      logger.info('Authentication successful', { user: username, ip: session.remoteAddress });
      callback(null, { user: username });
    } else {
      logger.warn('Authentication failed', { user: username, ip: session.remoteAddress });
      callback(new Error('Invalid credentials'));
    }
  },

  onData(stream, session, callback) {
    stats.emailsReceived++;
    
    let emailData = '';
    stream.on('data', chunk => {
      emailData += chunk.toString();
    });
    
    stream.on('end', () => {
      try {
        // Log email details
        logger.info('Email received', {
          from: session.envelope.mailFrom?.address,
          to: session.envelope.rcptTo?.map(addr => addr.address),
          user: session.user,
          size: emailData.length
        });
        
        stats.emailsProcessed++;
        callback();
      } catch (error) {
        stats.emailsFailed++;
        logger.error('Failed to process email', error);
        callback(error);
      }
    });
  },

  onClose(session) {
    stats.connectionsActive--;
    logger.info('Connection closed', { ip: session.remoteAddress });
  }
});

// Health check server
const app = express();

app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    uptime: Date.now() - stats.uptime,
    stats: stats,
    timestamp: new Date().toISOString()
  });
});

app.get('/stats', (req, res) => {
  res.json({
    ...stats,
    uptime: Date.now() - stats.uptime,
    timestamp: new Date().toISOString()
  });
});

// Start servers
server.listen(config.smtp.port, config.smtp.host, () => {
  logger.info(`SMTP Server listening on ${config.smtp.host}:${config.smtp.port}`);
});

app.listen(config.health.port, () => {
  logger.info(`Health server listening on port ${config.health.port}`);
});

// Error handling
server.on('error', (err) => {
  logger.error('SMTP Server error:', err);
});

process.on('SIGTERM', () => {
  logger.info('Shutting down SMTP server...');
  server.close(() => {
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('Shutting down SMTP server...');
  server.close(() => {
    process.exit(0);
  });
});
