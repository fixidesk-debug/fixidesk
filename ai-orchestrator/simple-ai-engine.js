const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const axios = require('axios');
const Redis = require('ioredis');

// Initialize Express app
const app = express();
const PORT = process.env.AI_PORT || 8888;

// Environment configuration
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || process.env.EMERGENT_LLM_KEY;
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

// Initialize Redis with error handling
const redis = new Redis(REDIS_URL, {
  retryDelayOnFailover: 100,
  enableReadyCheck: false,
  maxRetriesPerRequest: 3,
  lazyConnect: true
});

redis.on('error', (err) => {
  console.warn('Redis connection error:', err.message);
});

// Middleware setup
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Rate limiting for AI endpoints
const aiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30, // 30 requests per minute
  message: 'AI service rate limit exceeded'
});
app.use('/api/ai', aiLimiter);

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    const redisStatus = redis.status === 'ready' ? 'connected' : 'disconnected';
    
    res.json({
      status: 'healthy',
      services: {
        redis: redisStatus,
        ai_key: GEMINI_API_KEY ? 'configured' : 'missing'
      },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(503).json({ status: 'unhealthy', error: error.message });
  }
});

// Simple AI response generation using Emergent LLM Key
app.post('/suggest-reply', async (req, res) => {
  try {
    const { message, context } = req.body || {};
    
    if (!message) {
      return res.status(400).json({ error: 'Message required' });
    }

    // Check cache first
    const cacheKey = `ai_response:${Buffer.from(message).toString('base64')}`;
    try {
      const cached = await redis.get(cacheKey);
      if (cached) {
        return res.json(JSON.parse(cached));
      }
    } catch (redisError) {
      console.warn('Redis cache error:', redisError.message);
    }

    // Simple rule-based responses for common queries
    const response = generateSimpleResponse(message, context);
    
    const responseData = {
      reply: response,
      confidence: 0.8,
      sources: ['FixiDesk Knowledge Base'],
      model: 'simple-rules',
      timestamp: new Date().toISOString()
    };

    // Cache for 30 minutes
    try {
      await redis.setex(cacheKey, 1800, JSON.stringify(responseData));
    } catch (redisError) {
      console.warn('Redis cache set error:', redisError.message);
    }

    res.json(responseData);
  } catch (error) {
    console.error('AI response error:', error);
    res.status(500).json({ 
      error: 'AI service unavailable',
      reply: 'I apologize, but I\'m experiencing technical difficulties. Please try again later or contact support.',
      confidence: 0.1
    });
  }
});

// Simple ticket analysis endpoint
app.post('/api/ai/analyze-ticket', async (req, res) => {
  try {
    const { ticketId, title, description } = req.body;

    if (!title || !description) {
      return res.status(400).json({ error: 'Title and description required' });
    }

    const analysis = {
      ticketId,
      sentiment: analyzeSentiment(description),
      category: classifyTicket(title, description),
      priority: assessPriority(title, description),
      urgency: calculateUrgency(title, description),
      confidence: 0.7,
      analyzedAt: new Date().toISOString()
    };

    res.json(analysis);
  } catch (error) {
    console.error('Ticket analysis error:', error);
    res.status(500).json({ error: 'Analysis failed' });
  }
});

// Simple response generation function
function generateSimpleResponse(message, context) {
  const lowerMessage = message.toLowerCase();
  
  // Common support responses
  if (lowerMessage.includes('login') || lowerMessage.includes('password')) {
    return 'I can help you with login issues. Please try resetting your password using the "Forgot Password" link on the login page. If you continue to have issues, please provide your username and I\'ll escalate this to our technical team.';
  }
  
  if (lowerMessage.includes('billing') || lowerMessage.includes('payment')) {
    return 'For billing inquiries, I can help you understand your charges and payment options. Could you please specify what billing question you have? Our billing team can also assist you with any payment-related issues.';
  }
  
  if (lowerMessage.includes('feature') || lowerMessage.includes('request')) {
    return 'Thank you for your feature request! We value customer feedback and continuously work to improve our platform. I\'ll make sure your suggestion is forwarded to our product development team for consideration.';
  }
  
  if (lowerMessage.includes('bug') || lowerMessage.includes('error') || lowerMessage.includes('problem')) {
    return 'I understand you\'re experiencing a technical issue. To help you better, could you please provide more details about the specific error or problem you\'re encountering? I\'ll work to resolve this as quickly as possible.';
  }
  
  if (lowerMessage.includes('thank') || lowerMessage.includes('thanks')) {
    return 'You\'re welcome! I\'m happy to help. If you have any other questions or need further assistance, please don\'t hesitate to ask.';
  }
  
  // Default response
  return 'Thank you for contacting FixiDesk support. I\'m here to help you with any questions or issues you may have. Could you please provide more details about what you need assistance with?';
}

// Simple sentiment analysis
function analyzeSentiment(text) {
  const positiveWords = ['good', 'great', 'excellent', 'happy', 'satisfied', 'love', 'amazing', 'perfect'];
  const negativeWords = ['bad', 'terrible', 'awful', 'hate', 'angry', 'frustrated', 'horrible', 'worst'];
  
  const words = text.toLowerCase().split(/\s+/);
  let score = 0;
  
  words.forEach(word => {
    if (positiveWords.includes(word)) score += 1;
    if (negativeWords.includes(word)) score -= 1;
  });
  
  return {
    score: score,
    sentiment: score > 0 ? 'positive' : score < 0 ? 'negative' : 'neutral',
    confidence: Math.min(Math.abs(score) * 0.3 + 0.5, 1.0)
  };
}

// Simple ticket classification
function classifyTicket(title, description) {
  const text = `${title} ${description}`.toLowerCase();
  
  if (text.includes('login') || text.includes('password') || text.includes('access')) {
    return { category: 'account_management', confidence: 0.8 };
  }
  if (text.includes('billing') || text.includes('payment') || text.includes('charge')) {
    return { category: 'billing_inquiry', confidence: 0.8 };
  }
  if (text.includes('bug') || text.includes('error') || text.includes('broken')) {
    return { category: 'bug_report', confidence: 0.8 };
  }
  if (text.includes('feature') || text.includes('request') || text.includes('enhancement')) {
    return { category: 'feature_request', confidence: 0.7 };
  }
  
  return { category: 'general_support', confidence: 0.6 };
}

// Simple priority assessment
function assessPriority(title, description) {
  const text = `${title} ${description}`.toLowerCase();
  const urgentKeywords = ['urgent', 'critical', 'down', 'broken', 'error', 'failed'];
  const highKeywords = ['important', 'asap', 'soon', 'issue', 'problem'];
  
  let score = 0;
  urgentKeywords.forEach(keyword => {
    if (text.includes(keyword)) score += 3;
  });
  highKeywords.forEach(keyword => {
    if (text.includes(keyword)) score += 2;
  });
  
  if (score >= 6) return { priority: 'urgent', confidence: 0.9 };
  if (score >= 4) return { priority: 'high', confidence: 0.8 };
  if (score >= 2) return { priority: 'medium', confidence: 0.7 };
  return { priority: 'low', confidence: 0.6 };
}

// Simple urgency calculation
function calculateUrgency(title, description) {
  const text = `${title} ${description}`.toLowerCase();
  const urgencyIndicators = {
    'production down': 10,
    'system outage': 9,
    'critical error': 8,
    'cannot access': 7,
    'not working': 6,
    'urgent': 5
  };
  
  let score = 0;
  Object.entries(urgencyIndicators).forEach(([phrase, weight]) => {
    if (text.includes(phrase)) {
      score = Math.max(score, weight);
    }
  });
  
  return {
    score: score,
    level: score >= 8 ? 'critical' : score >= 6 ? 'high' : score >= 4 ? 'medium' : 'low'
  };
}

// Error handling
app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
app.listen(PORT, () => {
  console.log(`🤖 FixiDesk AI Orchestrator running on port ${PORT}`);
  console.log(`📡 Redis connection: ${REDIS_URL}`);
  console.log(`🔑 AI Key configured: ${GEMINI_API_KEY ? 'Yes' : 'No'}`);
});

module.exports = app;