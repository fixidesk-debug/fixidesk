const express = require('express');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const crypto = require('crypto');
const { Pool } = require('pg');
const Redis = require('redis');
const winston = require('winston');
const rateLimit = require('express-rate-limit');
const { AuthMiddleware, BruteForceProtection } = require('./security-middleware');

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
  defaultMeta: { service: '2fa' },
  transports: [
    new winston.transports.File({ filename: 'logs/2fa.log' }),
    new winston.transports.Console()
  ]
});

// Rate limiting for 2FA operations
const twoFactorRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // limit each IP to 10 requests per windowMs
  message: { error: 'Too many 2FA attempts, please try again later' },
  standardHeaders: true,
  legacyHeaders: false
});

const router = express.Router();

// 2FA Configuration
const TWO_FACTOR_CONFIG = {
  ISSUER: 'FixiDesk',
  ALGORITHM: 'sha1',
  DIGITS: 6,
  PERIOD: 30,
  WINDOW: 2, // Allow 2 time steps before/after current time
  BACKUP_CODES_COUNT: 10
};

// Generate 2FA secret and QR code
router.post('/setup', AuthMiddleware.authenticateToken, twoFactorRateLimit, async (req, res) => {
  try {
    const userId = req.user.userId;
    const userEmail = req.user.email;

    // Check if 2FA is already enabled
    const userResult = await pool.query(
      'SELECT two_factor_enabled FROM users WHERE id = $1',
      [userId]
    );

    if (userResult.rows[0]?.two_factor_enabled) {
      return res.status(400).json({ error: '2FA is already enabled for this account' });
    }

    // Generate secret
    const secret = speakeasy.generateSecret({
      name: `${TWO_FACTOR_CONFIG.ISSUER} (${userEmail})`,
      issuer: TWO_FACTOR_CONFIG.ISSUER,
      length: 32
    });

    // Generate QR code
    const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url);

    // Store temporary secret (not yet confirmed)
    await redis.setEx(
      `2fa_setup:${userId}`,
      600, // 10 minutes
      JSON.stringify({
        secret: secret.base32,
        timestamp: Date.now()
      })
    );

    // Generate backup codes
    const backupCodes = generateBackupCodes();
    await redis.setEx(
      `2fa_backup_codes:${userId}`,
      600, // 10 minutes
      JSON.stringify(backupCodes)
    );

    logger.info(`2FA setup initiated for user: ${userEmail}`);

    res.json({
      secret: secret.base32,
      qrCode: qrCodeUrl,
      manualEntryKey: secret.base32,
      backupCodes: backupCodes,
      issuer: TWO_FACTOR_CONFIG.ISSUER
    });

  } catch (error) {
    logger.error('2FA setup error:', error);
    res.status(500).json({ error: 'Failed to setup 2FA' });
  }
});

// Verify and enable 2FA
router.post('/verify-setup', AuthMiddleware.authenticateToken, twoFactorRateLimit, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { token } = req.body;

    if (!token || !/^\d{6}$/.test(token)) {
      return res.status(400).json({ error: 'Invalid token format' });
    }

    // Get temporary secret
    const setupData = await redis.get(`2fa_setup:${userId}`);
    if (!setupData) {
      return res.status(400).json({ error: '2FA setup session expired. Please start over.' });
    }

    const { secret } = JSON.parse(setupData);

    // Verify token
    const verified = speakeasy.totp.verify({
      secret: secret,
      encoding: 'base32',
      token: token,
      window: TWO_FACTOR_CONFIG.WINDOW
    });

    if (!verified) {
      await BruteForceProtection.recordFailedAttempt(userId, '2fa_setup');
      logger.warn(`Invalid 2FA setup token for user: ${req.user.email}`);
      return res.status(400).json({ error: 'Invalid verification code' });
    }

    // Get backup codes
    const backupCodesData = await redis.get(`2fa_backup_codes:${userId}`);
    const backupCodes = backupCodesData ? JSON.parse(backupCodesData) : [];

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Enable 2FA for user
      await client.query(
        'UPDATE users SET two_factor_enabled = true, two_factor_secret = $1 WHERE id = $2',
        [secret, userId]
      );

      // Store backup codes
      for (const code of backupCodes) {
        const hashedCode = crypto.createHash('sha256').update(code).digest('hex');
        await client.query(
          'INSERT INTO two_factor_backup_codes (user_id, code_hash, created_at) VALUES ($1, $2, NOW())',
          [userId, hashedCode]
        );
      }

      // Create audit log
      await client.query(
        'INSERT INTO audit_logs (user_id, action, details, ip_address) VALUES ($1, $2, $3, $4)',
        [userId, '2fa_enabled', { method: 'totp' }, req.ip]
      );

      await client.query('COMMIT');

      // Clean up temporary data
      await redis.del(`2fa_setup:${userId}`);
      await redis.del(`2fa_backup_codes:${userId}`);

      logger.info(`2FA enabled for user: ${req.user.email}`);

      res.json({ 
        message: '2FA has been successfully enabled',
        backupCodes: backupCodes
      });

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

  } catch (error) {
    logger.error('2FA verification error:', error);
    res.status(500).json({ error: 'Failed to verify 2FA setup' });
  }
});

// Verify 2FA token during login
router.post('/verify', twoFactorRateLimit, async (req, res) => {
  try {
    const { email, token, isBackupCode = false } = req.body;

    if (!email || !token) {
      return res.status(400).json({ error: 'Email and token are required' });
    }

    // Check if account is locked
    const isLocked = await BruteForceProtection.isLocked(email, '2fa');
    if (isLocked) {
      return res.status(423).json({ error: 'Account temporarily locked due to failed attempts' });
    }

    // Get user
    const userResult = await pool.query(
      'SELECT id, email, two_factor_enabled, two_factor_secret FROM users WHERE email = $1',
      [email]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = userResult.rows[0];

    if (!user.two_factor_enabled) {
      return res.status(400).json({ error: '2FA is not enabled for this account' });
    }

    let verified = false;

    if (isBackupCode) {
      verified = await verifyBackupCode(user.id, token);
    } else {
      if (!/^\d{6}$/.test(token)) {
        return res.status(400).json({ error: 'Invalid token format' });
      }

      verified = speakeasy.totp.verify({
        secret: user.two_factor_secret,
        encoding: 'base32',
        token: token,
        window: TWO_FACTOR_CONFIG.WINDOW
      });
    }

    if (!verified) {
      await BruteForceProtection.recordFailedAttempt(email, '2fa');
      logger.warn(`Invalid 2FA token for user: ${email}`);
      return res.status(400).json({ error: 'Invalid verification code' });
    }

    // Clear failed attempts on successful verification
    await BruteForceProtection.clearFailedAttempts(email, '2fa');

    // Create audit log
    await pool.query(
      'INSERT INTO audit_logs (user_id, action, details, ip_address) VALUES ($1, $2, $3, $4)',
      [user.id, '2fa_verified', { method: isBackupCode ? 'backup_code' : 'totp' }, req.ip]
    );

    logger.info(`2FA verified for user: ${email}`);

    res.json({ 
      message: '2FA verification successful',
      userId: user.id
    });

  } catch (error) {
    logger.error('2FA verification error:', error);
    res.status(500).json({ error: 'Failed to verify 2FA' });
  }
});

// Disable 2FA
router.post('/disable', AuthMiddleware.authenticateToken, AuthMiddleware.requireTwoFactor, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { password, token } = req.body;

    if (!password || !token) {
      return res.status(400).json({ error: 'Password and 2FA token are required' });
    }

    // Verify password
    const userResult = await pool.query(
      'SELECT password_hash, two_factor_secret FROM users WHERE id = $1',
      [userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = userResult.rows[0];
    const bcrypt = require('bcryptjs');
    const passwordValid = await bcrypt.compare(password, user.password_hash);

    if (!passwordValid) {
      logger.warn(`Invalid password attempt during 2FA disable for user: ${req.user.email}`);
      return res.status(400).json({ error: 'Invalid password' });
    }

    // Verify 2FA token
    const verified = speakeasy.totp.verify({
      secret: user.two_factor_secret,
      encoding: 'base32',
      token: token,
      window: TWO_FACTOR_CONFIG.WINDOW
    });

    if (!verified) {
      logger.warn(`Invalid 2FA token during disable for user: ${req.user.email}`);
      return res.status(400).json({ error: 'Invalid 2FA token' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Disable 2FA
      await client.query(
        'UPDATE users SET two_factor_enabled = false, two_factor_secret = NULL WHERE id = $1',
        [userId]
      );

      // Remove backup codes
      await client.query(
        'DELETE FROM two_factor_backup_codes WHERE user_id = $1',
        [userId]
      );

      // Create audit log
      await client.query(
        'INSERT INTO audit_logs (user_id, action, details, ip_address) VALUES ($1, $2, $3, $4)',
        [userId, '2fa_disabled', {}, req.ip]
      );

      await client.query('COMMIT');

      logger.info(`2FA disabled for user: ${req.user.email}`);

      res.json({ message: '2FA has been successfully disabled' });

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

  } catch (error) {
    logger.error('2FA disable error:', error);
    res.status(500).json({ error: 'Failed to disable 2FA' });
  }
});

// Generate new backup codes
router.post('/backup-codes/regenerate', AuthMiddleware.authenticateToken, AuthMiddleware.requireTwoFactor, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({ error: '2FA token is required' });
    }

    // Get user's 2FA secret
    const userResult = await pool.query(
      'SELECT two_factor_secret FROM users WHERE id = $1',
      [userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Verify 2FA token
    const verified = speakeasy.totp.verify({
      secret: userResult.rows[0].two_factor_secret,
      encoding: 'base32',
      token: token,
      window: TWO_FACTOR_CONFIG.WINDOW
    });

    if (!verified) {
      logger.warn(`Invalid 2FA token during backup codes regeneration for user: ${req.user.email}`);
      return res.status(400).json({ error: 'Invalid 2FA token' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Remove old backup codes
      await client.query(
        'DELETE FROM two_factor_backup_codes WHERE user_id = $1',
        [userId]
      );

      // Generate new backup codes
      const backupCodes = generateBackupCodes();
      
      for (const code of backupCodes) {
        const hashedCode = crypto.createHash('sha256').update(code).digest('hex');
        await client.query(
          'INSERT INTO two_factor_backup_codes (user_id, code_hash, created_at) VALUES ($1, $2, NOW())',
          [userId, hashedCode]
        );
      }

      // Create audit log
      await client.query(
        'INSERT INTO audit_logs (user_id, action, details, ip_address) VALUES ($1, $2, $3, $4)',
        [userId, '2fa_backup_codes_regenerated', {}, req.ip]
      );

      await client.query('COMMIT');

      logger.info(`Backup codes regenerated for user: ${req.user.email}`);

      res.json({ 
        message: 'New backup codes generated successfully',
        backupCodes: backupCodes
      });

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

  } catch (error) {
    logger.error('Backup codes regeneration error:', error);
    res.status(500).json({ error: 'Failed to regenerate backup codes' });
  }
});

// Get 2FA status
router.get('/status', AuthMiddleware.authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;

    const userResult = await pool.query(
      'SELECT two_factor_enabled FROM users WHERE id = $1',
      [userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const backupCodesResult = await pool.query(
      'SELECT COUNT(*) as count FROM two_factor_backup_codes WHERE user_id = $1 AND used_at IS NULL',
      [userId]
    );

    res.json({
      enabled: userResult.rows[0].two_factor_enabled,
      backupCodesRemaining: parseInt(backupCodesResult.rows[0].count)
    });

  } catch (error) {
    logger.error('2FA status error:', error);
    res.status(500).json({ error: 'Failed to get 2FA status' });
  }
});

// Helper functions
function generateBackupCodes() {
  const codes = [];
  for (let i = 0; i < TWO_FACTOR_CONFIG.BACKUP_CODES_COUNT; i++) {
    // Generate 8-character alphanumeric code
    const code = crypto.randomBytes(4).toString('hex').toUpperCase();
    codes.push(code);
  }
  return codes;
}

async function verifyBackupCode(userId, code) {
  try {
    const hashedCode = crypto.createHash('sha256').update(code.toUpperCase()).digest('hex');
    
    const result = await pool.query(
      'SELECT id FROM two_factor_backup_codes WHERE user_id = $1 AND code_hash = $2 AND used_at IS NULL',
      [userId, hashedCode]
    );

    if (result.rows.length === 0) {
      return false;
    }

    // Mark backup code as used
    await pool.query(
      'UPDATE two_factor_backup_codes SET used_at = NOW() WHERE id = $1',
      [result.rows[0].id]
    );

    // Create audit log
    await pool.query(
      'INSERT INTO audit_logs (user_id, action, details) VALUES ($1, $2, $3)',
      [userId, '2fa_backup_code_used', { backup_code_id: result.rows[0].id }]
    );

    return true;

  } catch (error) {
    logger.error('Backup code verification error:', error);
    return false;
  }
}

// Middleware to check if 2FA is required for user
const require2FA = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const userResult = await pool.query(
      'SELECT two_factor_enabled FROM users WHERE id = $1',
      [req.user.userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (userResult.rows[0].two_factor_enabled) {
      // Check if 2FA has been verified in this session
      const sessionKey = `2fa_verified:${req.user.userId}`;
      const verified = await redis.get(sessionKey);
      
      if (!verified) {
        return res.status(401).json({ 
          error: '2FA verification required',
          requires2FA: true
        });
      }
    }

    next();

  } catch (error) {
    logger.error('2FA requirement check error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Mark 2FA as verified for session
const mark2FAVerified = async (userId, sessionDuration = 3600) => {
  const sessionKey = `2fa_verified:${userId}`;
  await redis.setEx(sessionKey, sessionDuration, 'true');
};

module.exports = {
  router,
  require2FA,
  mark2FAVerified,
  TWO_FACTOR_CONFIG
};
