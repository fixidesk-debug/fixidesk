const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const tf = require('@tensorflow/tfjs-node');
const natural = require('natural');
const sentiment = require('sentiment');
const Redis = require('redis');
const { Pool } = require('pg');
const winston = require('winston');

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3005;

// Environment configuration
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'your-gemini-api-key';
const REDIS_URL = process.env.REDIS_URL || 'redis://redis:6379';
const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://localhost:5432/fixidesk';

// Initialize services
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
const redis = Redis.createClient({ url: REDIS_URL });
const pool = new Pool({ connectionString: DATABASE_URL });
const sentimentAnalyzer = new sentiment();

// Initialize ML models
let churnPredictionModel = null;
let ticketClassificationModel = null;
let responseGenerationModel = null;

// Configure logger
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'ai-orchestrator' },
  transports: [
    new winston.transports.File({ filename: 'logs/ai-error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/ai-combined.log' }),
    new winston.transports.Console({ format: winston.format.simple() })
  ]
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

// Initialize connections
async function initializeServices() {
  try {
    await redis.connect();
    await loadMLModels();
    logger.info('AI Orchestrator services initialized');
  } catch (error) {
    logger.error('Failed to initialize services:', error);
    process.exit(1);
  }
}

// Load and initialize ML models
async function loadMLModels() {
  try {
    // Load pre-trained models (in production, these would be actual trained models)
    churnPredictionModel = await createChurnPredictionModel();
    ticketClassificationModel = await createTicketClassificationModel();
    responseGenerationModel = await initializeResponseModel();
    
    logger.info('ML models loaded successfully');
  } catch (error) {
    logger.error('Failed to load ML models:', error);
    throw error;
  }
}

// Create churn prediction model
async function createChurnPredictionModel() {
  const model = tf.sequential({
    layers: [
      tf.layers.dense({ inputShape: [10], units: 64, activation: 'relu' }),
      tf.layers.dropout({ rate: 0.3 }),
      tf.layers.dense({ units: 32, activation: 'relu' }),
      tf.layers.dropout({ rate: 0.2 }),
      tf.layers.dense({ units: 16, activation: 'relu' }),
      tf.layers.dense({ units: 1, activation: 'sigmoid' })
    ]
  });

  model.compile({
    optimizer: tf.train.adam(0.001),
    loss: 'binaryCrossentropy',
    metrics: ['accuracy']
  });

  return model;
}

// Create ticket classification model
async function createTicketClassificationModel() {
  const model = tf.sequential({
    layers: [
      tf.layers.dense({ inputShape: [100], units: 128, activation: 'relu' }),
      tf.layers.dropout({ rate: 0.4 }),
      tf.layers.dense({ units: 64, activation: 'relu' }),
      tf.layers.dropout({ rate: 0.3 }),
      tf.layers.dense({ units: 32, activation: 'relu' }),
      tf.layers.dense({ units: 8, activation: 'softmax' }) // 8 categories
    ]
  });

  model.compile({
    optimizer: tf.train.adam(0.001),
    loss: 'categoricalCrossentropy',
    metrics: ['accuracy']
  });

  return model;
}

// Initialize response generation model
async function initializeResponseModel() {
  return genAI.getGenerativeModel({ model: "gemini-pro" });
}

// AI-powered ticket analysis
app.post('/api/ai/analyze-ticket', async (req, res) => {
  try {
    const { ticketId, title, description, customerHistory } = req.body;

    if (!title || !description) {
      return res.status(400).json({ error: 'Title and description required' });
    }

    // Check cache first
    const cacheKey = `ticket_analysis:${ticketId}`;
    const cached = await redis.get(cacheKey);
    if (cached) {
      return res.json(JSON.parse(cached));
    }

    // Parallel analysis
    const [
      sentimentResult,
      categoryPrediction,
      priorityAssessment,
      urgencyScore,
      similarTickets
    ] = await Promise.all([
      analyzeSentiment(description),
      classifyTicket(title, description),
      assessPriority(title, description, customerHistory),
      calculateUrgencyScore(title, description),
      findSimilarTickets(title, description)
    ]);

    const analysis = {
      ticketId,
      sentiment: sentimentResult,
      category: categoryPrediction,
      priority: priorityAssessment,
      urgency: urgencyScore,
      similarTickets: similarTickets,
      confidence: calculateOverallConfidence([
        sentimentResult.confidence,
        categoryPrediction.confidence,
        priorityAssessment.confidence
      ]),
      analyzedAt: new Date().toISOString()
    };

    // Cache for 1 hour
    await redis.setEx(cacheKey, 3600, JSON.stringify(analysis));

    // Store analysis in database
    await storeTicketAnalysis(ticketId, analysis);

    res.json(analysis);
  } catch (error) {
    logger.error('Ticket analysis error:', error);
    res.status(500).json({ error: 'Analysis failed' });
  }
});

// Sentiment analysis
async function analyzeSentiment(text) {
  try {
    const result = sentimentAnalyzer.analyze(text);
    
    return {
      score: result.score,
      comparative: result.comparative,
      sentiment: result.score > 0 ? 'positive' : result.score < 0 ? 'negative' : 'neutral',
      confidence: Math.abs(result.comparative) > 0.5 ? 0.8 : 0.6,
      tokens: result.tokens,
      words: result.words
    };
  } catch (error) {
    logger.error('Sentiment analysis error:', error);
    return { sentiment: 'neutral', confidence: 0.5 };
  }
}

// Ticket classification
async function classifyTicket(title, description) {
  try {
    const text = `${title} ${description}`.toLowerCase();
    
    // Feature extraction using TF-IDF
    const features = extractTextFeatures(text);
    const prediction = await ticketClassificationModel.predict(features).data();
    
    const categories = [
      'technical_issue', 'billing_inquiry', 'account_management', 
      'product_question', 'bug_report', 'feature_request', 
      'integration_help', 'general_support'
    ];
    
    const maxIndex = prediction.indexOf(Math.max(...prediction));
    
    return {
      category: categories[maxIndex],
      confidence: prediction[maxIndex],
      probabilities: categories.reduce((acc, cat, idx) => {
        acc[cat] = prediction[idx];
        return acc;
      }, {})
    };
  } catch (error) {
    logger.error('Classification error:', error);
    return { category: 'general_support', confidence: 0.5 };
  }
}

// Priority assessment
async function assessPriority(title, description, customerHistory = {}) {
  try {
    const urgentKeywords = ['urgent', 'critical', 'down', 'broken', 'error', 'failed', 'not working'];
    const highKeywords = ['important', 'asap', 'soon', 'issue', 'problem'];
    
    const text = `${title} ${description}`.toLowerCase();
    
    let priorityScore = 0;
    
    // Keyword analysis
    urgentKeywords.forEach(keyword => {
      if (text.includes(keyword)) priorityScore += 3;
    });
    
    highKeywords.forEach(keyword => {
      if (text.includes(keyword)) priorityScore += 2;
    });
    
    // Customer tier influence
    if (customerHistory.tier === 'premium') priorityScore += 2;
    if (customerHistory.tier === 'enterprise') priorityScore += 3;
    
    // Previous escalations
    if (customerHistory.recentEscalations > 0) priorityScore += 2;
    
    let priority, confidence;
    
    if (priorityScore >= 6) {
      priority = 'urgent';
      confidence = 0.9;
    } else if (priorityScore >= 4) {
      priority = 'high';
      confidence = 0.8;
    } else if (priorityScore >= 2) {
      priority = 'medium';
      confidence = 0.7;
    } else {
      priority = 'low';
      confidence = 0.6;
    }
    
    return {
      priority,
      confidence,
      score: priorityScore,
      factors: {
        keywordMatch: priorityScore,
        customerTier: customerHistory.tier || 'standard',
        escalationHistory: customerHistory.recentEscalations || 0
      }
    };
  } catch (error) {
    logger.error('Priority assessment error:', error);
    return { priority: 'medium', confidence: 0.5 };
  }
}

// Calculate urgency score
async function calculateUrgencyScore(title, description) {
  const text = `${title} ${description}`.toLowerCase();
  
  const urgencyIndicators = {
    'production down': 10,
    'system outage': 9,
    'critical error': 8,
    'cannot access': 7,
    'not working': 6,
    'urgent': 5,
    'asap': 4,
    'important': 3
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

// Find similar tickets
async function findSimilarTickets(title, description) {
  try {
    const query = `
      SELECT id, title, description, status, resolution_summary,
             ts_rank(search_vector, plainto_tsquery('english', $1)) as rank
      FROM tickets 
      WHERE search_vector @@ plainto_tsquery('english', $1)
        AND status IN ('resolved', 'closed')
      ORDER BY rank DESC
      LIMIT 5
    `;
    
    const result = await pool.query(query, [`${title} ${description}`]);
    
    return result.rows.map(row => ({
      id: row.id,
      title: row.title,
      similarity: row.rank,
      resolution: row.resolution_summary
    }));
  } catch (error) {
    logger.error('Similar tickets search error:', error);
    return [];
  }
}

// AI response generation
app.post('/api/ai/generate-response', async (req, res) => {
  try {
    const { ticketId, context, customerMessage, tone = 'professional' } = req.body;

    if (!customerMessage) {
      return res.status(400).json({ error: 'Customer message required' });
    }

    // Check cache
    const cacheKey = `response:${Buffer.from(customerMessage).toString('base64')}`;
    const cached = await redis.get(cacheKey);
    if (cached) {
      return res.json(JSON.parse(cached));
    }

    // Generate response using Gemini
    const prompt = buildResponsePrompt(customerMessage, context, tone);
    const result = await responseGenerationModel.generateContent(prompt);
    const response = result.response.text();

    // Analyze generated response
    const responseAnalysis = await analyzeGeneratedResponse(response);

    const responseData = {
      ticketId,
      generatedResponse: response,
      confidence: responseAnalysis.confidence,
      tone: responseAnalysis.detectedTone,
      sentiment: responseAnalysis.sentiment,
      suggestions: responseAnalysis.suggestions,
      metadata: {
        model: 'gemini-pro',
        generatedAt: new Date().toISOString(),
        promptTokens: prompt.length,
        responseTokens: response.length
      }
    };

    // Cache for 30 minutes
    await redis.setEx(cacheKey, 1800, JSON.stringify(responseData));

    res.json(responseData);
  } catch (error) {
    logger.error('Response generation error:', error);
    res.status(500).json({ error: 'Response generation failed' });
  }
});

// Build response generation prompt
function buildResponsePrompt(customerMessage, context, tone) {
  return `
You are a professional customer support agent for FixiDesk. Generate a helpful, ${tone} response to the following customer message.

Context:
- Customer Tier: ${context?.customerTier || 'Standard'}
- Previous Interactions: ${context?.previousInteractions || 'None'}
- Product: ${context?.product || 'FixiDesk Platform'}
- Issue Category: ${context?.category || 'General'}

Customer Message:
"${customerMessage}"

Guidelines:
- Be empathetic and understanding
- Provide clear, actionable solutions
- Use a ${tone} tone
- Keep response concise but comprehensive
- Include next steps if applicable
- Avoid technical jargon unless necessary

Response:
`;
}

// Analyze generated response quality
async function analyzeGeneratedResponse(response) {
  const sentiment = sentimentAnalyzer.analyze(response);
  
  return {
    confidence: 0.85, // Would be calculated based on various factors
    detectedTone: sentiment.score > 0 ? 'positive' : 'neutral',
    sentiment: sentiment,
    suggestions: [
      'Consider adding a personal touch',
      'Include estimated resolution time'
    ]
  };
}

// Churn prediction
app.post('/api/ai/predict-churn', async (req, res) => {
  try {
    const { customerId } = req.body;

    if (!customerId) {
      return res.status(400).json({ error: 'Customer ID required' });
    }

    // Check cache
    const cacheKey = `churn_prediction:${customerId}`;
    const cached = await redis.get(cacheKey);
    if (cached) {
      return res.json(JSON.parse(cached));
    }

    // Get customer features
    const customerFeatures = await extractCustomerFeatures(customerId);
    
    // Make prediction
    const prediction = await churnPredictionModel.predict(customerFeatures).data();
    const churnProbability = prediction[0];

    // Generate insights
    const insights = await generateChurnInsights(customerId, churnProbability, customerFeatures);

    const result = {
      customerId,
      churnProbability: churnProbability,
      riskLevel: churnProbability > 0.7 ? 'high' : churnProbability > 0.4 ? 'medium' : 'low',
      insights: insights,
      recommendations: generateChurnRecommendations(churnProbability),
      predictedAt: new Date().toISOString()
    };

    // Cache for 24 hours
    await redis.setEx(cacheKey, 86400, JSON.stringify(result));

    // Store prediction in database
    await storeChurnPrediction(customerId, result);

    res.json(result);
  } catch (error) {
    logger.error('Churn prediction error:', error);
    res.status(500).json({ error: 'Churn prediction failed' });
  }
});

// Extract customer features for churn prediction
async function extractCustomerFeatures(customerId) {
  try {
    const query = `
      SELECT 
        c.lifetime_value,
        c.satisfaction_score,
        EXTRACT(DAYS FROM (NOW() - c.last_interaction)) as days_since_last_interaction,
        COUNT(t.id) as total_tickets,
        COUNT(t.id) FILTER (WHERE t.status = 'open') as open_tickets,
        AVG(t.satisfaction_rating) as avg_ticket_satisfaction,
        COUNT(t.id) FILTER (WHERE t.priority = 'high' OR t.priority = 'urgent') as high_priority_tickets,
        EXTRACT(DAYS FROM (NOW() - c.created_at)) as customer_age_days,
        COUNT(DISTINCT DATE(t.created_at)) as active_days,
        c.tier
      FROM customers c
      LEFT JOIN tickets t ON c.id = t.customer_id AND t.created_at >= NOW() - INTERVAL '90 days'
      WHERE c.id = $1
      GROUP BY c.id, c.lifetime_value, c.satisfaction_score, c.last_interaction, c.created_at, c.tier
    `;

    const result = await pool.query(query, [customerId]);
    
    if (result.rows.length === 0) {
      throw new Error('Customer not found');
    }

    const data = result.rows[0];
    
    // Normalize features
    return tf.tensor2d([[
      (data.lifetime_value || 0) / 10000, // Normalize to 0-1 range
      (data.satisfaction_score || 3) / 5,
      Math.min((data.days_since_last_interaction || 0) / 30, 1),
      Math.min((data.total_tickets || 0) / 50, 1),
      Math.min((data.open_tickets || 0) / 10, 1),
      (data.avg_ticket_satisfaction || 3) / 5,
      Math.min((data.high_priority_tickets || 0) / 10, 1),
      Math.min((data.customer_age_days || 0) / 365, 1),
      Math.min((data.active_days || 0) / 90, 1),
      data.tier === 'premium' ? 0.8 : data.tier === 'enterprise' ? 1.0 : 0.5
    ]]);
  } catch (error) {
    logger.error('Feature extraction error:', error);
    throw error;
  }
}

// Generate churn insights
async function generateChurnInsights(customerId, churnProbability, features) {
  const insights = [];
  
  if (churnProbability > 0.7) {
    insights.push({
      type: 'high_risk',
      message: 'Customer shows strong indicators of potential churn',
      factors: ['Low engagement', 'Recent negative feedback', 'Decreased usage']
    });
  }
  
  if (churnProbability > 0.4) {
    insights.push({
      type: 'warning',
      message: 'Customer engagement has declined recently',
      factors: ['Reduced activity', 'Unresolved issues']
    });
  }
  
  return insights;
}

// Generate churn prevention recommendations
function generateChurnRecommendations(churnProbability) {
  const recommendations = [];
  
  if (churnProbability > 0.7) {
    recommendations.push(
      'Immediate account manager intervention required',
      'Offer personalized support session',
      'Consider account credit or service upgrade',
      'Schedule executive check-in call'
    );
  } else if (churnProbability > 0.4) {
    recommendations.push(
      'Proactive outreach recommended',
      'Review recent support interactions',
      'Offer additional training or resources',
      'Monitor account activity closely'
    );
  } else {
    recommendations.push(
      'Continue regular engagement',
      'Share relevant product updates',
      'Maintain current service level'
    );
  }
  
  return recommendations;
}

// Workload optimization
app.post('/api/ai/optimize-workload', async (req, res) => {
  try {
    const { timeframe = '7d' } = req.body;

    // Get current workload data
    const workloadData = await getWorkloadData(timeframe);
    
    // Generate optimization recommendations
    const optimization = await generateWorkloadOptimization(workloadData);

    res.json(optimization);
  } catch (error) {
    logger.error('Workload optimization error:', error);
    res.status(500).json({ error: 'Workload optimization failed' });
  }
});

// Get workload data
async function getWorkloadData(timeframe) {
  const days = parseInt(timeframe.replace('d', ''));
  
  const query = `
    SELECT 
      u.id,
      u.name,
      u.role,
      COUNT(t.id) as ticket_count,
      AVG(EXTRACT(EPOCH FROM (COALESCE(t.resolved_at, NOW()) - t.created_at))/3600) as avg_handling_time,
      COUNT(t.id) FILTER (WHERE t.status = 'open') as open_tickets,
      AVG(t.satisfaction_rating) as avg_satisfaction
    FROM users u
    LEFT JOIN tickets t ON u.id = t.assigned_to 
      AND t.created_at >= NOW() - INTERVAL '${days} days'
    WHERE u.role IN ('agent', 'supervisor') AND u.active = true
    GROUP BY u.id, u.name, u.role
    ORDER BY ticket_count DESC
  `;

  const result = await pool.query(query);
  return result.rows;
}

// Generate workload optimization recommendations
async function generateWorkloadOptimization(workloadData) {
  const agents = workloadData.filter(u => u.role === 'agent');
  const avgTickets = agents.reduce((sum, agent) => sum + (agent.ticket_count || 0), 0) / agents.length;
  
  const overloaded = agents.filter(agent => (agent.ticket_count || 0) > avgTickets * 1.3);
  const underutilized = agents.filter(agent => (agent.ticket_count || 0) < avgTickets * 0.7);
  
  const recommendations = [];
  
  if (overloaded.length > 0) {
    recommendations.push({
      type: 'redistribution',
      priority: 'high',
      message: `${overloaded.length} agent(s) are handling significantly more tickets than average`,
      agents: overloaded.map(a => a.name),
      action: 'Redistribute workload or add temporary support'
    });
  }
  
  if (underutilized.length > 0) {
    recommendations.push({
      type: 'capacity',
      priority: 'medium',
      message: `${underutilized.length} agent(s) have capacity for additional tickets`,
      agents: underutilized.map(a => a.name),
      action: 'Assign additional tickets or cross-training opportunities'
    });
  }

  return {
    currentWorkload: workloadData,
    averageTicketsPerAgent: avgTickets,
    recommendations: recommendations,
    optimizationScore: calculateOptimizationScore(workloadData),
    generatedAt: new Date().toISOString()
  };
}

// Calculate optimization score
function calculateOptimizationScore(workloadData) {
  const agents = workloadData.filter(u => u.role === 'agent');
  if (agents.length === 0) return 100;
  
  const ticketCounts = agents.map(a => a.ticket_count || 0);
  const mean = ticketCounts.reduce((a, b) => a + b, 0) / ticketCounts.length;
  const variance = ticketCounts.reduce((sum, count) => sum + Math.pow(count - mean, 2), 0) / ticketCounts.length;
  const standardDeviation = Math.sqrt(variance);
  
  // Lower standard deviation = better distribution = higher score
  const score = Math.max(0, 100 - (standardDeviation / mean) * 100);
  return Math.round(score);
}

// Utility functions
function extractTextFeatures(text) {
  // Simple TF-IDF implementation for demonstration
  const words = text.split(/\s+/).filter(word => word.length > 2);
  const features = new Array(100).fill(0);
  
  words.forEach((word, index) => {
    if (index < 100) {
      features[index] = 1;
    }
  });
  
  return tf.tensor2d([features]);
}

function calculateOverallConfidence(confidences) {
  return confidences.reduce((sum, conf) => sum + conf, 0) / confidences.length;
}

// Store analysis results
async function storeTicketAnalysis(ticketId, analysis) {
  try {
    const query = `
      INSERT INTO ai_insights (type, entity_type, entity_id, confidence_score, prediction, model_version, expires_at)
      VALUES ('ticket_analysis', 'ticket', $1, $2, $3, 'v1.0', NOW() + INTERVAL '30 days')
      ON CONFLICT (entity_type, entity_id, type) 
      DO UPDATE SET 
        confidence_score = $2,
        prediction = $3,
        created_at = NOW()
    `;
    
    await pool.query(query, [ticketId, analysis.confidence, JSON.stringify(analysis)]);
  } catch (error) {
    logger.error('Failed to store ticket analysis:', error);
  }
}

// Store churn prediction
async function storeChurnPrediction(customerId, prediction) {
  try {
    const query = `
      INSERT INTO ai_insights (type, entity_type, entity_id, confidence_score, prediction, model_version, expires_at)
      VALUES ('churn_prediction', 'customer', $1, $2, $3, 'v1.0', NOW() + INTERVAL '7 days')
      ON CONFLICT (entity_type, entity_id, type) 
      DO UPDATE SET 
        confidence_score = $2,
        prediction = $3,
        created_at = NOW()
    `;
    
    await pool.query(query, [customerId, prediction.churnProbability, JSON.stringify(prediction)]);
  } catch (error) {
    logger.error('Failed to store churn prediction:', error);
  }
}

// Health check
app.get('/health', async (req, res) => {
  try {
    await redis.ping();
    await pool.query('SELECT 1');
    
    res.json({
      status: 'healthy',
      services: {
        redis: 'connected',
        database: 'connected',
        models: {
          churn: churnPredictionModel ? 'loaded' : 'not loaded',
          classification: ticketClassificationModel ? 'loaded' : 'not loaded',
          response: responseGenerationModel ? 'loaded' : 'not loaded'
        }
      }
    });
  } catch (error) {
    res.status(503).json({ status: 'unhealthy', error: error.message });
  }
});

// Error handling
app.use((error, req, res, next) => {
  logger.error('Unhandled error:', error);
  res.status(500).json({ error: 'Internal server error' });
});

// Initialize and start server
initializeServices().then(() => {
  app.listen(PORT, () => {
    logger.info(`AI Orchestrator running on port ${PORT}`);
  });
});

module.exports = app;
