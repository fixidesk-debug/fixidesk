const express = require('express');
const { Pool } = require('pg');
const Redis = require('redis');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const winston = require('winston');

const router = express.Router();

// Database and Redis connections
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const redis = Redis.createClient({ url: process.env.REDIS_URL });

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [new winston.transports.Console()]
});

// Middleware for rate limiting check
const rateLimitMiddleware = async (req, res, next) => {
  try {
    const customerId = req.user?.customerId || req.headers['x-customer-id'];
    if (!customerId) return next();

    const endpoint = req.route?.path || req.path;
    const method = req.method;

    const result = await pool.query(
      'SELECT check_rate_limit($1, $2, $3) as check_result',
      [customerId, endpoint, method]
    );

    const checkResult = result.rows[0].check_result;
    
    if (!checkResult.allowed) {
      return res.status(429).json({
        error: 'Rate limit exceeded',
        details: checkResult
      });
    }

    // Record the usage
    await pool.query(
      'SELECT record_rate_limit_usage($1, $2, $3)',
      [customerId, endpoint, method]
    );

    next();
  } catch (error) {
    logger.error('Rate limit check error:', error);
    next(); // Continue on error to avoid blocking requests
  }
};

// Get customer usage
router.get('/usage', rateLimitMiddleware, async (req, res) => {
  try {
    const customerId = req.user?.customerId || req.query.customer_id;
    
    if (!customerId) {
      return res.status(400).json({ error: 'Customer ID required' });
    }

    const result = await pool.query(
      'SELECT get_usage_summary($1) as usage_summary',
      [customerId]
    );

    res.json(result.rows[0].usage_summary);
  } catch (error) {
    logger.error('Get usage error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Record usage
router.post('/usage', rateLimitMiddleware, async (req, res) => {
  try {
    const { customer_id, metric_name, quantity = 1, metadata = {} } = req.body;

    if (!customer_id || !metric_name) {
      return res.status(400).json({ error: 'customer_id and metric_name required' });
    }

    const result = await pool.query(
      'SELECT record_usage($1, $2, $3, $4) as usage_id',
      [customer_id, metric_name, quantity, JSON.stringify(metadata)]
    );

    res.json({ usage_id: result.rows[0].usage_id });
  } catch (error) {
    logger.error('Record usage error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get subscription plans
router.get('/plans', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, name, display_name, description, price_monthly, price_yearly, features, limits
      FROM subscription_plans 
      WHERE is_active = true 
      ORDER BY price_monthly ASC
    `);

    res.json(result.rows);
  } catch (error) {
    logger.error('Get plans error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create subscription
router.post('/subscribe', rateLimitMiddleware, async (req, res) => {
  try {
    const { customer_id, plan_id, billing_cycle = 'monthly', payment_method_id } = req.body;

    if (!customer_id || !plan_id) {
      return res.status(400).json({ error: 'customer_id and plan_id required' });
    }

    // Get plan details
    const planResult = await pool.query(
      'SELECT * FROM subscription_plans WHERE id = $1 AND is_active = true',
      [plan_id]
    );

    if (planResult.rows.length === 0) {
      return res.status(404).json({ error: 'Plan not found' });
    }

    const plan = planResult.rows[0];
    const amount = billing_cycle === 'yearly' ? plan.price_yearly : plan.price_monthly;

    // Create Stripe subscription
    const stripeSubscription = await stripe.subscriptions.create({
      customer: customer_id,
      items: [{
        price_data: {
          currency: 'usd',
          product_data: { name: plan.display_name },
          unit_amount: Math.round(amount * 100),
          recurring: { interval: billing_cycle === 'yearly' ? 'year' : 'month' }
        }
      }],
      default_payment_method: payment_method_id,
      expand: ['latest_invoice.payment_intent']
    });

    // Save subscription to database
    const subscriptionResult = await pool.query(`
      INSERT INTO customer_subscriptions (
        customer_id, plan_id, status, billing_cycle,
        current_period_start, current_period_end,
        stripe_subscription_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `, [
      customer_id, plan_id, stripeSubscription.status, billing_cycle,
      new Date(stripeSubscription.current_period_start * 1000),
      new Date(stripeSubscription.current_period_end * 1000),
      stripeSubscription.id
    ]);

    res.json({
      subscription: subscriptionResult.rows[0],
      stripe_subscription: stripeSubscription
    });
  } catch (error) {
    logger.error('Create subscription error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Cancel subscription
router.post('/cancel', rateLimitMiddleware, async (req, res) => {
  try {
    const { subscription_id, cancel_at_period_end = true } = req.body;

    if (!subscription_id) {
      return res.status(400).json({ error: 'subscription_id required' });
    }

    // Get subscription
    const subResult = await pool.query(
      'SELECT * FROM customer_subscriptions WHERE id = $1',
      [subscription_id]
    );

    if (subResult.rows.length === 0) {
      return res.status(404).json({ error: 'Subscription not found' });
    }

    const subscription = subResult.rows[0];

    // Cancel in Stripe
    if (subscription.stripe_subscription_id) {
      await stripe.subscriptions.update(subscription.stripe_subscription_id, {
        cancel_at_period_end
      });
    }

    // Update database
    await pool.query(`
      UPDATE customer_subscriptions 
      SET cancel_at_period_end = $1, canceled_at = $2, updated_at = NOW()
      WHERE id = $3
    `, [cancel_at_period_end, cancel_at_period_end ? null : new Date(), subscription_id]);

    res.json({ message: 'Subscription canceled successfully' });
  } catch (error) {
    logger.error('Cancel subscription error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Webhook handler for Stripe events
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    logger.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    switch (event.type) {
      case 'invoice.payment_succeeded':
        await handlePaymentSucceeded(event.data.object);
        break;
      case 'invoice.payment_failed':
        await handlePaymentFailed(event.data.object);
        break;
      case 'customer.subscription.updated':
        await handleSubscriptionUpdated(event.data.object);
        break;
      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(event.data.object);
        break;
      default:
        logger.info(`Unhandled event type: ${event.type}`);
    }

    res.json({ received: true });
  } catch (error) {
    logger.error('Webhook handler error:', error);
    res.status(500).json({ error: 'Webhook handler failed' });
  }
});

// Webhook handlers
async function handlePaymentSucceeded(invoice) {
  await pool.query(`
    UPDATE customer_subscriptions 
    SET status = 'active', updated_at = NOW()
    WHERE stripe_subscription_id = $1
  `, [invoice.subscription]);
}

async function handlePaymentFailed(invoice) {
  await pool.query(`
    UPDATE customer_subscriptions 
    SET status = 'past_due', updated_at = NOW()
    WHERE stripe_subscription_id = $1
  `, [invoice.subscription]);
}

async function handleSubscriptionUpdated(subscription) {
  await pool.query(`
    UPDATE customer_subscriptions 
    SET 
      status = $1,
      current_period_start = $2,
      current_period_end = $3,
      updated_at = NOW()
    WHERE stripe_subscription_id = $4
  `, [
    subscription.status,
    new Date(subscription.current_period_start * 1000),
    new Date(subscription.current_period_end * 1000),
    subscription.id
  ]);
}

async function handleSubscriptionDeleted(subscription) {
  await pool.query(`
    UPDATE customer_subscriptions 
    SET status = 'canceled', canceled_at = NOW(), updated_at = NOW()
    WHERE stripe_subscription_id = $1
  `, [subscription.id]);
}

module.exports = router;
