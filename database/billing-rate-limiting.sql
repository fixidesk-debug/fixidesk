-- =====================================================
-- BILLING AND RATE LIMITING SYSTEM
-- Industrial-Grade Multi-Tenant Billing with Usage Tracking
-- =====================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_cron";

-- =====================================================
-- BILLING SCHEMA
-- =====================================================

-- Subscription plans table
CREATE TABLE IF NOT EXISTS subscription_plans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL UNIQUE,
    display_name VARCHAR(200) NOT NULL,
    description TEXT,
    price_monthly DECIMAL(10,2) NOT NULL DEFAULT 0,
    price_yearly DECIMAL(10,2) NOT NULL DEFAULT 0,
    features JSONB NOT NULL DEFAULT '{}',
    limits JSONB NOT NULL DEFAULT '{}',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Customer subscriptions
CREATE TABLE IF NOT EXISTS customer_subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL,
    plan_id UUID NOT NULL REFERENCES subscription_plans(id),
    status VARCHAR(50) NOT NULL DEFAULT 'active',
    billing_cycle VARCHAR(20) NOT NULL DEFAULT 'monthly',
    current_period_start TIMESTAMP WITH TIME ZONE NOT NULL,
    current_period_end TIMESTAMP WITH TIME ZONE NOT NULL,
    trial_end TIMESTAMP WITH TIME ZONE,
    cancel_at_period_end BOOLEAN DEFAULT false,
    canceled_at TIMESTAMP WITH TIME ZONE,
    stripe_subscription_id VARCHAR(255),
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Usage tracking
CREATE TABLE IF NOT EXISTS usage_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL,
    subscription_id UUID REFERENCES customer_subscriptions(id),
    metric_name VARCHAR(100) NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price DECIMAL(10,4),
    total_cost DECIMAL(10,2),
    period_start TIMESTAMP WITH TIME ZONE NOT NULL,
    period_end TIMESTAMP WITH TIME ZONE NOT NULL,
    recorded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    metadata JSONB DEFAULT '{}'
);

-- Rate limiting rules
CREATE TABLE IF NOT EXISTS rate_limit_rules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    plan_id UUID REFERENCES subscription_plans(id),
    endpoint_pattern VARCHAR(255) NOT NULL,
    method VARCHAR(10) NOT NULL DEFAULT 'ALL',
    requests_per_minute INTEGER NOT NULL DEFAULT 60,
    requests_per_hour INTEGER NOT NULL DEFAULT 1000,
    requests_per_day INTEGER NOT NULL DEFAULT 10000,
    burst_limit INTEGER NOT NULL DEFAULT 100,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Rate limiting tracking
CREATE TABLE IF NOT EXISTS rate_limit_usage (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL,
    endpoint VARCHAR(255) NOT NULL,
    method VARCHAR(10) NOT NULL,
    requests_count INTEGER NOT NULL DEFAULT 1,
    window_start TIMESTAMP WITH TIME ZONE NOT NULL,
    window_end TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Billing invoices
CREATE TABLE IF NOT EXISTS billing_invoices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL,
    subscription_id UUID REFERENCES customer_subscriptions(id),
    invoice_number VARCHAR(100) UNIQUE NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'draft',
    subtotal DECIMAL(10,2) NOT NULL DEFAULT 0,
    tax_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
    total_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    due_date TIMESTAMP WITH TIME ZONE,
    paid_at TIMESTAMP WITH TIME ZONE,
    stripe_invoice_id VARCHAR(255),
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Invoice line items
CREATE TABLE IF NOT EXISTS invoice_line_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID NOT NULL REFERENCES billing_invoices(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price DECIMAL(10,2) NOT NULL,
    total_amount DECIMAL(10,2) NOT NULL,
    metadata JSONB DEFAULT '{}'
);

-- =====================================================
-- INDEXES FOR PERFORMANCE
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_customer_subscriptions_customer_id ON customer_subscriptions(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_subscriptions_status ON customer_subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_usage_records_customer_period ON usage_records(customer_id, period_start, period_end);
CREATE INDEX IF NOT EXISTS idx_rate_limit_usage_customer_window ON rate_limit_usage(customer_id, window_start, window_end);
CREATE INDEX IF NOT EXISTS idx_billing_invoices_customer_id ON billing_invoices(customer_id);

-- =====================================================
-- DEFAULT SUBSCRIPTION PLANS
-- =====================================================

INSERT INTO subscription_plans (name, display_name, description, price_monthly, price_yearly, features, limits) VALUES
('starter', 'Starter Plan', 'Perfect for small teams getting started', 29.00, 290.00, 
 '{"ai_responses": true, "basic_analytics": true, "email_support": true}',
 '{"api_calls_per_month": 10000, "users": 5, "tickets_per_month": 500, "storage_gb": 10}'),
 
('pro', 'Professional Plan', 'Advanced features for growing businesses', 79.00, 790.00,
 '{"ai_responses": true, "advanced_analytics": true, "priority_support": true, "custom_integrations": true}',
 '{"api_calls_per_month": 50000, "users": 25, "tickets_per_month": 2500, "storage_gb": 100}'),
 
('enterprise', 'Enterprise Plan', 'Full-featured solution for large organizations', 199.00, 1990.00,
 '{"ai_responses": true, "advanced_analytics": true, "priority_support": true, "custom_integrations": true, "white_label": true, "sso": true}',
 '{"api_calls_per_month": 200000, "users": -1, "tickets_per_month": -1, "storage_gb": 1000}');

-- =====================================================
-- DEFAULT RATE LIMITING RULES
-- =====================================================

INSERT INTO rate_limit_rules (plan_id, endpoint_pattern, method, requests_per_minute, requests_per_hour, requests_per_day) 
SELECT 
    sp.id,
    '/api/*',
    'ALL',
    CASE 
        WHEN sp.name = 'starter' THEN 30
        WHEN sp.name = 'pro' THEN 100
        WHEN sp.name = 'enterprise' THEN 500
    END,
    CASE 
        WHEN sp.name = 'starter' THEN 1000
        WHEN sp.name = 'pro' THEN 5000
        WHEN sp.name = 'enterprise' THEN 20000
    END,
    CASE 
        WHEN sp.name = 'starter' THEN 10000
        WHEN sp.name = 'pro' THEN 50000
        WHEN sp.name = 'enterprise' THEN 200000
    END
FROM subscription_plans sp;

-- =====================================================
-- BILLING FUNCTIONS
-- =====================================================

-- Function to get customer's current subscription
CREATE OR REPLACE FUNCTION get_customer_subscription(p_customer_id UUID)
RETURNS TABLE (
    subscription_id UUID,
    plan_name VARCHAR,
    status VARCHAR,
    limits JSONB,
    current_period_end TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        cs.id,
        sp.name,
        cs.status,
        sp.limits,
        cs.current_period_end
    FROM customer_subscriptions cs
    JOIN subscription_plans sp ON cs.plan_id = sp.id
    WHERE cs.customer_id = p_customer_id 
    AND cs.status = 'active'
    ORDER BY cs.created_at DESC
    LIMIT 1;
END;
$$ LANGUAGE plpgsql;

-- Function to record usage
CREATE OR REPLACE FUNCTION record_usage(
    p_customer_id UUID,
    p_metric_name VARCHAR,
    p_quantity INTEGER DEFAULT 1,
    p_metadata JSONB DEFAULT '{}'
) RETURNS UUID AS $$
DECLARE
    v_usage_id UUID;
    v_subscription_id UUID;
    v_period_start TIMESTAMP WITH TIME ZONE;
    v_period_end TIMESTAMP WITH TIME ZONE;
BEGIN
    -- Get current subscription
    SELECT subscription_id INTO v_subscription_id
    FROM get_customer_subscription(p_customer_id)
    LIMIT 1;
    
    -- Calculate current billing period
    v_period_start := date_trunc('month', NOW());
    v_period_end := v_period_start + INTERVAL '1 month';
    
    -- Insert usage record
    INSERT INTO usage_records (
        customer_id, subscription_id, metric_name, quantity,
        period_start, period_end, metadata
    ) VALUES (
        p_customer_id, v_subscription_id, p_metric_name, p_quantity,
        v_period_start, v_period_end, p_metadata
    ) RETURNING id INTO v_usage_id;
    
    RETURN v_usage_id;
END;
$$ LANGUAGE plpgsql;

-- Function to check rate limits
CREATE OR REPLACE FUNCTION check_rate_limit(
    p_customer_id UUID,
    p_endpoint VARCHAR,
    p_method VARCHAR DEFAULT 'GET'
) RETURNS JSONB AS $$
DECLARE
    v_plan_name VARCHAR;
    v_rule RECORD;
    v_current_usage RECORD;
    v_result JSONB;
BEGIN
    -- Get customer's plan
    SELECT plan_name INTO v_plan_name
    FROM get_customer_subscription(p_customer_id)
    LIMIT 1;
    
    IF v_plan_name IS NULL THEN
        RETURN jsonb_build_object('allowed', false, 'reason', 'No active subscription');
    END IF;
    
    -- Get rate limit rule
    SELECT * INTO v_rule
    FROM rate_limit_rules rl
    JOIN subscription_plans sp ON rl.plan_id = sp.id
    WHERE sp.name = v_plan_name
    AND (rl.endpoint_pattern = p_endpoint OR p_endpoint LIKE rl.endpoint_pattern)
    AND (rl.method = 'ALL' OR rl.method = p_method)
    AND rl.is_active = true
    ORDER BY length(rl.endpoint_pattern) DESC
    LIMIT 1;
    
    IF v_rule IS NULL THEN
        RETURN jsonb_build_object('allowed', true, 'reason', 'No rate limit rule found');
    END IF;
    
    -- Check current usage in different windows
    SELECT 
        COALESCE(SUM(CASE WHEN window_start >= NOW() - INTERVAL '1 minute' THEN requests_count END), 0) as minute_usage,
        COALESCE(SUM(CASE WHEN window_start >= NOW() - INTERVAL '1 hour' THEN requests_count END), 0) as hour_usage,
        COALESCE(SUM(CASE WHEN window_start >= NOW() - INTERVAL '1 day' THEN requests_count END), 0) as day_usage
    INTO v_current_usage
    FROM rate_limit_usage
    WHERE customer_id = p_customer_id
    AND endpoint = p_endpoint
    AND method = p_method;
    
    -- Check limits
    IF v_current_usage.minute_usage >= v_rule.requests_per_minute THEN
        RETURN jsonb_build_object('allowed', false, 'reason', 'Minute limit exceeded', 'limit', v_rule.requests_per_minute, 'current', v_current_usage.minute_usage);
    END IF;
    
    IF v_current_usage.hour_usage >= v_rule.requests_per_hour THEN
        RETURN jsonb_build_object('allowed', false, 'reason', 'Hour limit exceeded', 'limit', v_rule.requests_per_hour, 'current', v_current_usage.hour_usage);
    END IF;
    
    IF v_current_usage.day_usage >= v_rule.requests_per_day THEN
        RETURN jsonb_build_object('allowed', false, 'reason', 'Day limit exceeded', 'limit', v_rule.requests_per_day, 'current', v_current_usage.day_usage);
    END IF;
    
    RETURN jsonb_build_object('allowed', true, 'remaining_minute', v_rule.requests_per_minute - v_current_usage.minute_usage);
END;
$$ LANGUAGE plpgsql;

-- Function to record rate limit usage
CREATE OR REPLACE FUNCTION record_rate_limit_usage(
    p_customer_id UUID,
    p_endpoint VARCHAR,
    p_method VARCHAR DEFAULT 'GET'
) RETURNS VOID AS $$
DECLARE
    v_window_start TIMESTAMP WITH TIME ZONE;
    v_window_end TIMESTAMP WITH TIME ZONE;
BEGIN
    v_window_start := date_trunc('minute', NOW());
    v_window_end := v_window_start + INTERVAL '1 minute';
    
    INSERT INTO rate_limit_usage (customer_id, endpoint, method, window_start, window_end)
    VALUES (p_customer_id, p_endpoint, p_method, v_window_start, v_window_end)
    ON CONFLICT (customer_id, endpoint, method, window_start) 
    DO UPDATE SET requests_count = rate_limit_usage.requests_count + 1;
END;
$$ LANGUAGE plpgsql;

-- Function to get usage summary
CREATE OR REPLACE FUNCTION get_usage_summary(
    p_customer_id UUID,
    p_period_start TIMESTAMP WITH TIME ZONE DEFAULT date_trunc('month', NOW()),
    p_period_end TIMESTAMP WITH TIME ZONE DEFAULT date_trunc('month', NOW()) + INTERVAL '1 month'
) RETURNS JSONB AS $$
DECLARE
    v_result JSONB;
    v_subscription RECORD;
BEGIN
    -- Get subscription info
    SELECT * INTO v_subscription FROM get_customer_subscription(p_customer_id) LIMIT 1;
    
    -- Build usage summary
    SELECT jsonb_build_object(
        'subscription', jsonb_build_object(
            'plan', v_subscription.plan_name,
            'status', v_subscription.status,
            'period_end', v_subscription.current_period_end
        ),
        'usage', jsonb_object_agg(metric_name, total_quantity),
        'limits', v_subscription.limits,
        'period', jsonb_build_object(
            'start', p_period_start,
            'end', p_period_end
        )
    ) INTO v_result
    FROM (
        SELECT 
            metric_name,
            SUM(quantity) as total_quantity
        FROM usage_records
        WHERE customer_id = p_customer_id
        AND period_start >= p_period_start
        AND period_end <= p_period_end
        GROUP BY metric_name
    ) usage_data;
    
    RETURN COALESCE(v_result, jsonb_build_object('usage', '{}', 'limits', v_subscription.limits));
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- AUTOMATED CLEANUP AND MAINTENANCE
-- =====================================================

-- Clean old rate limit usage records (keep last 7 days)
CREATE OR REPLACE FUNCTION cleanup_rate_limit_usage() RETURNS VOID AS $$
BEGIN
    DELETE FROM rate_limit_usage 
    WHERE created_at < NOW() - INTERVAL '7 days';
END;
$$ LANGUAGE plpgsql;

-- Clean old usage records (keep last 2 years)
CREATE OR REPLACE FUNCTION cleanup_old_usage_records() RETURNS VOID AS $$
BEGIN
    DELETE FROM usage_records 
    WHERE recorded_at < NOW() - INTERVAL '2 years';
END;
$$ LANGUAGE plpgsql;

-- Schedule cleanup jobs (requires pg_cron extension)
SELECT cron.schedule('cleanup-rate-limits', '0 2 * * *', 'SELECT cleanup_rate_limit_usage();');
SELECT cron.schedule('cleanup-usage-records', '0 3 1 * *', 'SELECT cleanup_old_usage_records();');

-- =====================================================
-- TRIGGERS FOR AUTOMATIC UPDATES
-- =====================================================

-- Update subscription updated_at timestamp
CREATE OR REPLACE FUNCTION update_subscription_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_customer_subscriptions_timestamp
    BEFORE UPDATE ON customer_subscriptions
    FOR EACH ROW EXECUTE FUNCTION update_subscription_timestamp();

CREATE TRIGGER update_billing_invoices_timestamp
    BEFORE UPDATE ON billing_invoices
    FOR EACH ROW EXECUTE FUNCTION update_subscription_timestamp();

-- =====================================================
-- VIEWS FOR EASY QUERYING
-- =====================================================

-- Active subscriptions view
CREATE OR REPLACE VIEW active_subscriptions AS
SELECT 
    cs.*,
    sp.name as plan_name,
    sp.display_name,
    sp.limits,
    sp.features
FROM customer_subscriptions cs
JOIN subscription_plans sp ON cs.plan_id = sp.id
WHERE cs.status = 'active';

-- Monthly usage summary view
CREATE OR REPLACE VIEW monthly_usage_summary AS
SELECT 
    customer_id,
    DATE_TRUNC('month', period_start) as month,
    metric_name,
    SUM(quantity) as total_usage,
    COUNT(*) as usage_events
FROM usage_records
WHERE period_start >= DATE_TRUNC('month', NOW() - INTERVAL '12 months')
GROUP BY customer_id, DATE_TRUNC('month', period_start), metric_name;
