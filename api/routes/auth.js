const express = require('express');
const axios = require('axios');
const { 
  authRateLimit, 
  loginRateLimit, 
  validateToken, 
  requireRole, 
  auditLog, 
  validatePasswordPolicy,
  supabaseAdmin 
} = require('../middleware/auth');

const router = express.Router();

// Supabase client using direct API calls
class SupabaseClient {
  constructor() {
    this.baseUrl = process.env.SUPABASE_URL;
    this.anonKey = process.env.SUPABASE_ANON_KEY;
    this.headers = {
      'apikey': this.anonKey,
      'Content-Type': 'application/json'
    };
  }

  async signUp(credentials) {
    try {
      const response = await axios.post(`${this.baseUrl}/auth/v1/signup`, credentials, {
        headers: this.headers
      });
      return { data: response.data, error: null };
    } catch (error) {
      return { data: null, error: error.response?.data || error.message };
    }
  }

  async signInWithPassword(credentials) {
    try {
      const response = await axios.post(`${this.baseUrl}/auth/v1/token?grant_type=password`, credentials, {
        headers: this.headers
      });
      return { data: response.data, error: null };
    } catch (error) {
      return { data: null, error: error.response?.data || error.message };
    }
  }

  async refreshSession(refreshToken) {
    try {
      const response = await axios.post(`${this.baseUrl}/auth/v1/token?grant_type=refresh_token`, {
        refresh_token: refreshToken
      }, {
        headers: this.headers
      });
      return { data: response.data, error: null };
    } catch (error) {
      return { data: null, error: error.response?.data || error.message };
    }
  }

  async signOut() {
    try {
      const response = await axios.post(`${this.baseUrl}/auth/v1/logout`, {}, {
        headers: this.headers
      });
      return { error: null };
    } catch (error) {
      return { error: error.response?.data || error.message };
    }
  }
}

const supabase = new SupabaseClient();

// User registration endpoint
router.post('/register', authRateLimit, auditLog('REGISTER'), async (req, res) => {
  try {
    const { email, password, firstName, lastName, role = 'user' } = req.body;

    // Validate required fields
    if (!email || !password || !firstName || !lastName) {
      return res.status(400).json({
        error: 'Missing required fields',
        code: 'MISSING_FIELDS',
        required: ['email', 'password', 'firstName', 'lastName']
      });
    }

    // Validate password policy
    const passwordValidation = validatePasswordPolicy(password);
    if (!passwordValidation.isValid) {
      return res.status(400).json({
        error: 'Password does not meet security requirements',
        code: 'INVALID_PASSWORD',
        details: passwordValidation.errors
      });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        error: 'Invalid email format',
        code: 'INVALID_EMAIL'
      });
    }

    // Register user with Supabase
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          first_name: firstName,
          last_name: lastName,
          role: role,
          created_at: new Date().toISOString()
        }
      }
    });

    if (error) {
      console.error('Registration error:', error);
      return res.status(400).json({
        error: error.message,
        code: 'REGISTRATION_FAILED'
      });
    }

    // Return success response (don't include sensitive data)
    res.status(201).json({
      message: 'Registration successful. Please check your email for verification.',
      user: {
        id: data.user?.id,
        email: data.user?.email,
        email_confirmed_at: data.user?.email_confirmed_at
      }
    });

  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      error: 'Internal server error during registration',
      code: 'REGISTRATION_ERROR'
    });
  }
});

// User login endpoint
router.post('/login', loginRateLimit, auditLog('LOGIN'), async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        error: 'Email and password are required',
        code: 'MISSING_CREDENTIALS'
      });
    }

    // Authenticate with Supabase
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      console.error('Login error:', error);
      return res.status(401).json({
        error: 'Invalid credentials',
        code: 'INVALID_CREDENTIALS'
      });
    }

    // Return session data
    res.json({
      message: 'Login successful',
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at,
        expires_in: data.session.expires_in,
        token_type: data.session.token_type
      },
      user: {
        id: data.user.id,
        email: data.user.email,
        role: data.user.user_metadata?.role || 'user',
        first_name: data.user.user_metadata?.first_name,
        last_name: data.user.user_metadata?.last_name,
        email_confirmed_at: data.user.email_confirmed_at,
        last_sign_in_at: data.user.last_sign_in_at
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      error: 'Internal server error during login',
      code: 'LOGIN_ERROR'
    });
  }
});

// Token refresh endpoint
router.post('/refresh', authRateLimit, auditLog('REFRESH_TOKEN'), async (req, res) => {
  try {
    const { refresh_token } = req.body;

    if (!refresh_token) {
      return res.status(400).json({
        error: 'Refresh token is required',
        code: 'MISSING_REFRESH_TOKEN'
      });
    }

    // Refresh session with Supabase
    const { data, error } = await supabase.auth.refreshSession({
      refresh_token
    });

    if (error) {
      console.error('Token refresh error:', error);
      return res.status(401).json({
        error: 'Invalid refresh token',
        code: 'INVALID_REFRESH_TOKEN'
      });
    }

    res.json({
      message: 'Token refreshed successfully',
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_at: data.session.expires_at,
        expires_in: data.session.expires_in,
        token_type: data.session.token_type
      }
    });

  } catch (error) {
    console.error('Token refresh error:', error);
    res.status(500).json({
      error: 'Internal server error during token refresh',
      code: 'TOKEN_REFRESH_ERROR'
    });
  }
});

// User logout endpoint
router.post('/logout', validateToken, auditLog('LOGOUT'), async (req, res) => {
  try {
    // Sign out from Supabase
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error('Logout error:', error);
      return res.status(500).json({
        error: 'Logout failed',
        code: 'LOGOUT_FAILED'
      });
    }

    res.json({
      message: 'Logout successful'
    });

  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      error: 'Internal server error during logout',
      code: 'LOGOUT_ERROR'
    });
  }
});

// Get current user profile
router.get('/profile', validateToken, auditLog('GET_PROFILE'), async (req, res) => {
  try {
    res.json({
      user: {
        id: req.user.id,
        email: req.user.email,
        role: req.user.user_metadata?.role || req.user.app_metadata?.role || 'user',
        first_name: req.user.user_metadata?.first_name,
        last_name: req.user.user_metadata?.last_name,
        email_confirmed_at: req.user.email_confirmed_at,
        last_sign_in_at: req.user.last_sign_in_at,
        created_at: req.user.created_at
      }
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      error: 'Internal server error',
      code: 'PROFILE_ERROR'
    });
  }
});

// Update user profile
router.put('/profile', validateToken, auditLog('UPDATE_PROFILE'), async (req, res) => {
  try {
    const { first_name, last_name } = req.body;
    const updates = {};

    if (first_name) updates.first_name = first_name;
    if (last_name) updates.last_name = last_name;

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        error: 'No valid fields to update',
        code: 'NO_UPDATES'
      });
    }

    // Update user metadata
    const { data, error } = await supabaseAdmin.auth.updateUser(req.user.id, {
      user_metadata: updates
    });

    if (error) {
      console.error('Profile update error:', error);
      return res.status(500).json({
        error: 'Profile update failed',
        code: 'UPDATE_FAILED'
      });
    }

    res.json({
      message: 'Profile updated successfully',
      user: {
        id: data.user.id,
        email: data.user.email,
        first_name: data.user.user_metadata?.first_name,
        last_name: data.user.user_metadata?.last_name
      }
    });

  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({
      error: 'Internal server error during profile update',
      code: 'PROFILE_UPDATE_ERROR'
    });
  }
});

// Change password endpoint
router.post('/change-password', validateToken, authRateLimit, auditLog('CHANGE_PASSWORD'), async (req, res) => {
  try {
    const { current_password, new_password } = req.body;

    if (!current_password || !new_password) {
      return res.status(400).json({
        error: 'Current password and new password are required',
        code: 'MISSING_PASSWORDS'
      });
    }

    // Validate new password policy
    const passwordValidation = validatePasswordPolicy(new_password);
    if (!passwordValidation.isValid) {
      return res.status(400).json({
        error: 'New password does not meet security requirements',
        code: 'INVALID_NEW_PASSWORD',
        details: passwordValidation.errors
      });
    }

    // Update password with Supabase
    const { data, error } = await supabaseAdmin.auth.updateUser(req.user.id, {
      password: new_password
    });

    if (error) {
      console.error('Password change error:', error);
      return res.status(400).json({
        error: 'Password change failed',
        code: 'PASSWORD_CHANGE_FAILED'
      });
    }

    res.json({
      message: 'Password changed successfully'
    });

  } catch (error) {
    console.error('Password change error:', error);
    res.status(500).json({
      error: 'Internal server error during password change',
      code: 'PASSWORD_CHANGE_ERROR'
    });
  }
});

// Admin-only endpoint to manage users
router.get('/admin/users', validateToken, requireRole(['admin', 'super_admin']), auditLog('ADMIN_GET_USERS'), async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;

    // Get users from Supabase (admin operation)
    const { data, error } = await supabaseAdmin.auth.listUsers({
      page: parseInt(page),
      perPage: parseInt(limit)
    });

    if (error) {
      console.error('Admin get users error:', error);
      return res.status(500).json({
        error: 'Failed to fetch users',
        code: 'ADMIN_FETCH_USERS_FAILED'
      });
    }

    res.json({
      users: data.users.map(user => ({
        id: user.id,
        email: user.email,
        role: user.user_metadata?.role || user.app_metadata?.role || 'user',
        first_name: user.user_metadata?.first_name,
        last_name: user.user_metadata?.last_name,
        email_confirmed_at: user.email_confirmed_at,
        last_sign_in_at: user.last_sign_in_at,
        created_at: user.created_at
      })),
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: data.users.length
      }
    });

  } catch (error) {
    console.error('Admin get users error:', error);
    res.status(500).json({
      error: 'Internal server error',
      code: 'ADMIN_USERS_ERROR'
    });
  }
});

module.exports = router;
