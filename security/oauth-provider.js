const express = require('express');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const GitHubStrategy = require('passport-github2').Strategy;
const MicrosoftStrategy = require('passport-microsoft').Strategy;
const LinkedInStrategy = require('passport-linkedin-oauth2').Strategy;
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { Pool } = require('pg');
const Redis = require('redis');
const winston = require('winston');
const { SECURITY_CONFIG } = require('./security-middleware');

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
  defaultMeta: { service: 'oauth' },
  transports: [
    new winston.transports.File({ filename: 'logs/oauth.log' }),
    new winston.transports.Console()
  ]
});

// OAuth configuration
const OAUTH_CONFIG = {
  GOOGLE: {
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: `${process.env.BASE_URL}/auth/google/callback`,
    scope: ['profile', 'email']
  },
  GITHUB: {
    clientID: process.env.GITHUB_CLIENT_ID,
    clientSecret: process.env.GITHUB_CLIENT_SECRET,
    callbackURL: `${process.env.BASE_URL}/auth/github/callback`,
    scope: ['user:email']
  },
  MICROSOFT: {
    clientID: process.env.MICROSOFT_CLIENT_ID,
    clientSecret: process.env.MICROSOFT_CLIENT_SECRET,
    callbackURL: `${process.env.BASE_URL}/auth/microsoft/callback`,
    scope: ['user.read']
  },
  LINKEDIN: {
    clientID: process.env.LINKEDIN_CLIENT_ID,
    clientSecret: process.env.LINKEDIN_CLIENT_SECRET,
    callbackURL: `${process.env.BASE_URL}/auth/linkedin/callback`,
    scope: ['r_emailaddress', 'r_liteprofile']
  }
};

// Passport configuration
passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const result = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
    done(null, result.rows[0]);
  } catch (error) {
    done(error, null);
  }
});

// Google OAuth Strategy
if (OAUTH_CONFIG.GOOGLE.clientID && OAUTH_CONFIG.GOOGLE.clientSecret) {
  passport.use(new GoogleStrategy({
    clientID: OAUTH_CONFIG.GOOGLE.clientID,
    clientSecret: OAUTH_CONFIG.GOOGLE.clientSecret,
    callbackURL: OAUTH_CONFIG.GOOGLE.callbackURL
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      const user = await handleOAuthCallback('google', profile, {
        accessToken,
        refreshToken
      });
      return done(null, user);
    } catch (error) {
      logger.error('Google OAuth error:', error);
      return done(error, null);
    }
  }));
}

// GitHub OAuth Strategy
if (OAUTH_CONFIG.GITHUB.clientID && OAUTH_CONFIG.GITHUB.clientSecret) {
  passport.use(new GitHubStrategy({
    clientID: OAUTH_CONFIG.GITHUB.clientID,
    clientSecret: OAUTH_CONFIG.GITHUB.clientSecret,
    callbackURL: OAUTH_CONFIG.GITHUB.callbackURL
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      const user = await handleOAuthCallback('github', profile, {
        accessToken,
        refreshToken
      });
      return done(null, user);
    } catch (error) {
      logger.error('GitHub OAuth error:', error);
      return done(error, null);
    }
  }));
}

// Microsoft OAuth Strategy
if (OAUTH_CONFIG.MICROSOFT.clientID && OAUTH_CONFIG.MICROSOFT.clientSecret) {
  passport.use(new MicrosoftStrategy({
    clientID: OAUTH_CONFIG.MICROSOFT.clientID,
    clientSecret: OAUTH_CONFIG.MICROSOFT.clientSecret,
    callbackURL: OAUTH_CONFIG.MICROSOFT.callbackURL,
    scope: OAUTH_CONFIG.MICROSOFT.scope
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      const user = await handleOAuthCallback('microsoft', profile, {
        accessToken,
        refreshToken
      });
      return done(null, user);
    } catch (error) {
      logger.error('Microsoft OAuth error:', error);
      return done(error, null);
    }
  }));
}

// LinkedIn OAuth Strategy
if (OAUTH_CONFIG.LINKEDIN.clientID && OAUTH_CONFIG.LINKEDIN.clientSecret) {
  passport.use(new LinkedInStrategy({
    clientID: OAUTH_CONFIG.LINKEDIN.clientID,
    clientSecret: OAUTH_CONFIG.LINKEDIN.clientSecret,
    callbackURL: OAUTH_CONFIG.LINKEDIN.callbackURL,
    scope: OAUTH_CONFIG.LINKEDIN.scope
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      const user = await handleOAuthCallback('linkedin', profile, {
        accessToken,
        refreshToken
      });
      return done(null, user);
    } catch (error) {
      logger.error('LinkedIn OAuth error:', error);
      return done(error, null);
    }
  }));
}

// OAuth callback handler
async function handleOAuthCallback(provider, profile, tokens) {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    // Extract user information from profile
    const email = getEmailFromProfile(profile);
    const name = getNameFromProfile(profile);
    const avatar = getAvatarFromProfile(profile);
    
    if (!email) {
      throw new Error('No email provided by OAuth provider');
    }

    // Check if user exists
    let userResult = await client.query('SELECT * FROM users WHERE email = $1', [email]);
    let user;

    if (userResult.rows.length > 0) {
      // Update existing user
      user = userResult.rows[0];
      
      // Update user information
      await client.query(
        'UPDATE users SET name = $1, avatar_url = $2, last_login = NOW() WHERE id = $3',
        [name || user.name, avatar || user.avatar_url, user.id]
      );
      
      logger.info(`Existing user logged in via ${provider}: ${email}`);
    } else {
      // Create new user
      const userId = crypto.randomUUID();
      const insertResult = await client.query(
        `INSERT INTO users (id, email, name, avatar_url, role, active, email_verified, oauth_provider, created_at, last_login)
         VALUES ($1, $2, $3, $4, 'user', true, true, $5, NOW(), NOW()) RETURNING *`,
        [userId, email, name, avatar, provider]
      );
      
      user = insertResult.rows[0];
      logger.info(`New user created via ${provider}: ${email}`);
    }

    // Store or update OAuth tokens
    await storeOAuthTokens(client, user.id, provider, tokens, profile.id);

    // Create audit log
    await client.query(
      'INSERT INTO audit_logs (user_id, action, details, ip_address) VALUES ($1, $2, $3, $4)',
      [user.id, 'oauth_login', { provider, profile_id: profile.id }, '0.0.0.0']
    );

    await client.query('COMMIT');
    return user;
    
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

// Store OAuth tokens
async function storeOAuthTokens(client, userId, provider, tokens, profileId) {
  const encryptedAccessToken = encrypt(tokens.accessToken);
  const encryptedRefreshToken = tokens.refreshToken ? encrypt(tokens.refreshToken) : null;
  
  await client.query(
    `INSERT INTO oauth_tokens (user_id, provider, provider_user_id, access_token, refresh_token, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
     ON CONFLICT (user_id, provider) 
     DO UPDATE SET 
       access_token = $4,
       refresh_token = $5,
       updated_at = NOW()`,
    [userId, provider, profileId, encryptedAccessToken, encryptedRefreshToken]
  );
}

// Extract email from different provider profiles
function getEmailFromProfile(profile) {
  if (profile.emails && profile.emails.length > 0) {
    return profile.emails[0].value;
  }
  
  if (profile._json) {
    return profile._json.email || profile._json.emailAddress;
  }
  
  return null;
}

// Extract name from different provider profiles
function getNameFromProfile(profile) {
  if (profile.displayName) {
    return profile.displayName;
  }
  
  if (profile.name) {
    return `${profile.name.givenName || ''} ${profile.name.familyName || ''}`.trim();
  }
  
  if (profile._json) {
    return profile._json.name || profile._json.displayName;
  }
  
  return null;
}

// Extract avatar from different provider profiles
function getAvatarFromProfile(profile) {
  if (profile.photos && profile.photos.length > 0) {
    return profile.photos[0].value;
  }
  
  if (profile._json) {
    return profile._json.picture || profile._json.avatar_url || profile._json.pictureUrl;
  }
  
  return null;
}

// Encryption utilities for storing tokens
function encrypt(text) {
  if (!text) return null;
  
  const algorithm = 'aes-256-gcm';
  const key = crypto.scryptSync(SECURITY_CONFIG.JWT_SECRET, 'salt', 32);
  const iv = crypto.randomBytes(16);
  
  const cipher = crypto.createCipher(algorithm, key);
  cipher.setAAD(Buffer.from('oauth-token'));
  
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  const authTag = cipher.getAuthTag();
  
  return {
    encrypted,
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex')
  };
}

function decrypt(encryptedData) {
  if (!encryptedData) return null;
  
  const algorithm = 'aes-256-gcm';
  const key = crypto.scryptSync(SECURITY_CONFIG.JWT_SECRET, 'salt', 32);
  
  const decipher = crypto.createDecipher(algorithm, key);
  decipher.setAAD(Buffer.from('oauth-token'));
  decipher.setAuthTag(Buffer.from(encryptedData.authTag, 'hex'));
  
  let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  
  return decrypted;
}

// OAuth routes
const router = express.Router();

// Initiate OAuth flows
router.get('/google', passport.authenticate('google', { scope: OAUTH_CONFIG.GOOGLE.scope }));
router.get('/github', passport.authenticate('github', { scope: OAUTH_CONFIG.GITHUB.scope }));
router.get('/microsoft', passport.authenticate('microsoft', { scope: OAUTH_CONFIG.MICROSOFT.scope }));
router.get('/linkedin', passport.authenticate('linkedin', { scope: OAUTH_CONFIG.LINKEDIN.scope }));

// OAuth callbacks
router.get('/google/callback', 
  passport.authenticate('google', { failureRedirect: '/login?error=oauth_failed' }),
  handleSuccessfulAuth
);

router.get('/github/callback',
  passport.authenticate('github', { failureRedirect: '/login?error=oauth_failed' }),
  handleSuccessfulAuth
);

router.get('/microsoft/callback',
  passport.authenticate('microsoft', { failureRedirect: '/login?error=oauth_failed' }),
  handleSuccessfulAuth
);

router.get('/linkedin/callback',
  passport.authenticate('linkedin', { failureRedirect: '/login?error=oauth_failed' }),
  handleSuccessfulAuth
);

// Handle successful authentication
async function handleSuccessfulAuth(req, res) {
  try {
    const user = req.user;
    
    // Generate JWT tokens
    const accessToken = jwt.sign(
      { 
        userId: user.id, 
        email: user.email, 
        role: user.role,
        type: 'access'
      },
      SECURITY_CONFIG.JWT_SECRET,
      { expiresIn: SECURITY_CONFIG.JWT_EXPIRES_IN }
    );

    const refreshToken = jwt.sign(
      { 
        userId: user.id, 
        type: 'refresh'
      },
      SECURITY_CONFIG.JWT_REFRESH_SECRET,
      { expiresIn: SECURITY_CONFIG.JWT_REFRESH_EXPIRES_IN }
    );

    // Store refresh token
    await redis.setEx(
      `refresh_token:${user.id}`,
      7 * 24 * 60 * 60, // 7 days
      refreshToken
    );

    // Set secure cookies
    const cookieOptions = {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 15 * 60 * 1000 // 15 minutes for access token
    };

    res.cookie('accessToken', accessToken, cookieOptions);
    res.cookie('refreshToken', refreshToken, {
      ...cookieOptions,
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days for refresh token
    });

    // Redirect to dashboard
    res.redirect(`${process.env.FRONTEND_URL}/dashboard?auth=success`);
    
  } catch (error) {
    logger.error('OAuth success handler error:', error);
    res.redirect('/login?error=auth_failed');
  }
}

// Link OAuth account to existing user
router.post('/link/:provider', async (req, res) => {
  try {
    const { provider } = req.params;
    const userId = req.user.id;
    
    // Generate state parameter for security
    const state = crypto.randomBytes(32).toString('hex');
    await redis.setEx(`oauth_state:${state}`, 600, JSON.stringify({ userId, action: 'link' }));
    
    // Redirect to OAuth provider with state
    const authUrl = getAuthUrl(provider, state);
    res.json({ authUrl });
    
  } catch (error) {
    logger.error('OAuth link error:', error);
    res.status(500).json({ error: 'Failed to initiate OAuth linking' });
  }
});

// Unlink OAuth account
router.delete('/unlink/:provider', async (req, res) => {
  try {
    const { provider } = req.params;
    const userId = req.user.id;
    
    // Check if user has password or other OAuth providers
    const userResult = await pool.query(
      'SELECT password_hash FROM users WHERE id = $1',
      [userId]
    );
    
    const oauthCount = await pool.query(
      'SELECT COUNT(*) FROM oauth_tokens WHERE user_id = $1',
      [userId]
    );
    
    if (!userResult.rows[0].password_hash && parseInt(oauthCount.rows[0].count) <= 1) {
      return res.status(400).json({ 
        error: 'Cannot unlink the only authentication method' 
      });
    }
    
    // Remove OAuth tokens
    await pool.query(
      'DELETE FROM oauth_tokens WHERE user_id = $1 AND provider = $2',
      [userId, provider]
    );
    
    // Log the action
    await pool.query(
      'INSERT INTO audit_logs (user_id, action, details) VALUES ($1, $2, $3)',
      [userId, 'oauth_unlink', { provider }]
    );
    
    res.json({ message: 'OAuth account unlinked successfully' });
    
  } catch (error) {
    logger.error('OAuth unlink error:', error);
    res.status(500).json({ error: 'Failed to unlink OAuth account' });
  }
});

// Get user's linked OAuth accounts
router.get('/linked', async (req, res) => {
  try {
    const userId = req.user.id;
    
    const result = await pool.query(
      'SELECT provider, provider_user_id, created_at FROM oauth_tokens WHERE user_id = $1',
      [userId]
    );
    
    const linkedAccounts = result.rows.map(row => ({
      provider: row.provider,
      providerId: row.provider_user_id,
      linkedAt: row.created_at
    }));
    
    res.json({ linkedAccounts });
    
  } catch (error) {
    logger.error('Get linked accounts error:', error);
    res.status(500).json({ error: 'Failed to get linked accounts' });
  }
});

// Refresh OAuth tokens
router.post('/refresh/:provider', async (req, res) => {
  try {
    const { provider } = req.params;
    const userId = req.user.id;
    
    const tokenResult = await pool.query(
      'SELECT refresh_token FROM oauth_tokens WHERE user_id = $1 AND provider = $2',
      [userId, provider]
    );
    
    if (tokenResult.rows.length === 0) {
      return res.status(404).json({ error: 'OAuth account not found' });
    }
    
    const encryptedRefreshToken = tokenResult.rows[0].refresh_token;
    if (!encryptedRefreshToken) {
      return res.status(400).json({ error: 'No refresh token available' });
    }
    
    const refreshToken = decrypt(encryptedRefreshToken);
    
    // Refresh tokens with provider
    const newTokens = await refreshProviderTokens(provider, refreshToken);
    
    // Update stored tokens
    const client = await pool.connect();
    try {
      await storeOAuthTokens(client, userId, provider, newTokens, null);
      res.json({ message: 'Tokens refreshed successfully' });
    } finally {
      client.release();
    }
    
  } catch (error) {
    logger.error('OAuth token refresh error:', error);
    res.status(500).json({ error: 'Failed to refresh tokens' });
  }
});

// Helper function to refresh tokens with different providers
async function refreshProviderTokens(provider, refreshToken) {
  // Implementation would depend on each provider's token refresh endpoint
  // This is a simplified example
  throw new Error('Token refresh not implemented for this provider');
}

// Helper function to generate auth URLs
function getAuthUrl(provider, state) {
  const baseUrls = {
    google: 'https://accounts.google.com/oauth/authorize',
    github: 'https://github.com/login/oauth/authorize',
    microsoft: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    linkedin: 'https://www.linkedin.com/oauth/v2/authorization'
  };
  
  const config = OAUTH_CONFIG[provider.toUpperCase()];
  const params = new URLSearchParams({
    client_id: config.clientID,
    redirect_uri: config.callbackURL,
    scope: config.scope.join(' '),
    response_type: 'code',
    state: state
  });
  
  return `${baseUrls[provider]}?${params.toString()}`;
}

// OAuth middleware for API authentication
const oauthApiAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'OAuth token required' });
    }
    
    const token = authHeader.substring(7);
    
    // Verify with OAuth provider (simplified)
    const userInfo = await verifyOAuthToken(token);
    if (!userInfo) {
      return res.status(401).json({ error: 'Invalid OAuth token' });
    }
    
    // Find user in database
    const userResult = await pool.query(
      'SELECT * FROM users WHERE email = $1',
      [userInfo.email]
    );
    
    if (userResult.rows.length === 0) {
      return res.status(401).json({ error: 'User not found' });
    }
    
    req.user = userResult.rows[0];
    next();
    
  } catch (error) {
    logger.error('OAuth API auth error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
};

// Simplified OAuth token verification (would need proper implementation)
async function verifyOAuthToken(token) {
  // This would make requests to the OAuth provider's user info endpoint
  // Implementation depends on the specific provider
  return null;
}

module.exports = {
  router,
  oauthApiAuth,
  handleOAuthCallback,
  encrypt,
  decrypt
};
