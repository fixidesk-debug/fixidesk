-- FixiDesk Industrial-Grade Database Schema
-- PostgreSQL 15+ with Enterprise Features
-- Version: 2.0.0 Industrial Edition

BEGIN;

-- =====================================================
-- EXTENSIONS AND SECURITY SETUP
-- =====================================================

-- Core extensions for enterprise features
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "btree_gin";
CREATE EXTENSION IF NOT EXISTS "btree_gist";
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_partman";
CREATE EXTENSION IF NOT EXISTS "postgres_fdw";
CREATE EXTENSION IF NOT EXISTS "pg_prewarm";
CREATE EXTENSION IF NOT EXISTS "pg_buffercache";

-- Security and monitoring extensions
CREATE EXTENSION IF NOT EXISTS "pgaudit";

-- =====================================================
-- SECURITY SCHEMAS AND ROLES
-- =====================================================

-- Create security schemas
CREATE SCHEMA IF NOT EXISTS security;
CREATE SCHEMA IF NOT EXISTS monitoring;
CREATE SCHEMA IF NOT EXISTS archive;
CREATE SCHEMA IF NOT EXISTS analytics;

-- Create enterprise roles
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'fixidesk_admin') THEN
        CREATE ROLE fixidesk_admin WITH LOGIN SUPERUSER CREATEDB CREATEROLE;
    END IF;
    
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'fixidesk_app') THEN
        CREATE ROLE fixidesk_app WITH LOGIN;
    END IF;
    
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'fixidesk_readonly') THEN
        CREATE ROLE fixidesk_readonly WITH LOGIN;
    END IF;
    
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'fixidesk_analytics') THEN
        CREATE ROLE fixidesk_analytics WITH LOGIN;
    END IF;
END
$$;

-- =====================================================
-- ADVANCED CUSTOM TYPES
-- =====================================================

CREATE TYPE ticket_status AS ENUM (
    'draft', 'open', 'in_progress', 'pending_customer', 
    'pending_vendor', 'resolved', 'closed', 'escalated', 
    'cancelled', 'merged'
);

CREATE TYPE ticket_priority AS ENUM (
    'critical', 'high', 'medium', 'low', 'planning'
);

CREATE TYPE user_role AS ENUM (
    'super_admin', 'admin', 'supervisor', 'senior_agent', 
    'agent', 'junior_agent', 'customer', 'guest'
);

CREATE TYPE contact_type AS ENUM (
    'prospect', 'lead', 'opportunity', 'customer', 
    'partner', 'vendor', 'inactive'
);

CREATE TYPE campaign_status AS ENUM (
    'draft', 'scheduled', 'active', 'paused', 
    'completed', 'cancelled', 'archived'
);

CREATE TYPE data_classification AS ENUM (
    'public', 'internal', 'confidential', 'restricted'
);

CREATE TYPE audit_action AS ENUM (
    'CREATE', 'READ', 'UPDATE', 'DELETE', 'LOGIN', 
    'LOGOUT', 'EXPORT', 'IMPORT', 'BACKUP', 'RESTORE'
);

-- =====================================================
-- CORE TABLES WITH ENTERPRISE FEATURES
-- =====================================================

-- Tenants table for multi-tenancy
CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    domain VARCHAR(255),
    status VARCHAR(50) DEFAULT 'active',
    plan VARCHAR(50) DEFAULT 'standard',
    settings JSONB DEFAULT '{}',
    limits JSONB DEFAULT '{}',
    encryption_key BYTEA,
    data_classification data_classification DEFAULT 'internal',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    
    CONSTRAINT chk_tenant_slug CHECK (slug ~ '^[a-z0-9-]+$'),
    CONSTRAINT chk_tenant_name_length CHECK (char_length(name) >= 2)
);

-- Enhanced external users with security features
CREATE TABLE external_users (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    role user_role NOT NULL DEFAULT 'agent',
    active BOOLEAN DEFAULT true,
    verified BOOLEAN DEFAULT false,
    last_login TIMESTAMPTZ,
    last_activity TIMESTAMPTZ,
    failed_login_attempts INTEGER DEFAULT 0,
    locked_until TIMESTAMPTZ,
    password_changed_at TIMESTAMPTZ,
    two_factor_enabled BOOLEAN DEFAULT false,
    two_factor_secret BYTEA,
    avatar_url TEXT,
    timezone VARCHAR(50) DEFAULT 'UTC',
    language VARCHAR(10) DEFAULT 'en',
    preferences JSONB DEFAULT '{}',
    security_settings JSONB DEFAULT '{}',
    data_classification data_classification DEFAULT 'internal',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    
    CONSTRAINT uk_external_users_tenant_email UNIQUE (tenant_id, email),
    CONSTRAINT chk_email_format CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$'),
    CONSTRAINT chk_name_length CHECK (char_length(name) >= 2),
    CONSTRAINT chk_failed_attempts CHECK (failed_login_attempts >= 0 AND failed_login_attempts <= 10),
    CONSTRAINT fk_external_users_auth_id FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- Partitioned customers table with enhanced constraints
CREATE TABLE customers (
    id UUID DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    company VARCHAR(255),
    industry VARCHAR(100),
    website TEXT,
    address JSONB,
    status VARCHAR(50) DEFAULT 'active',
    tier VARCHAR(50) DEFAULT 'standard',
    lifetime_value DECIMAL(15,2) DEFAULT 0,
    satisfaction_score DECIMAL(3,2),
    risk_score DECIMAL(3,2),
    last_interaction TIMESTAMPTZ,
    custom_fields JSONB DEFAULT '{}',
    tags TEXT[],
    data_classification data_classification DEFAULT 'confidential',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,
    
    CONSTRAINT pk_customers PRIMARY KEY (id, tenant_id),
    CONSTRAINT fk_customers_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id),
    CONSTRAINT uk_customers_tenant_email UNIQUE (tenant_id, email),
    CONSTRAINT chk_customer_name CHECK (char_length(name) >= 1),
    CONSTRAINT chk_lifetime_value CHECK (lifetime_value >= 0),
    CONSTRAINT chk_satisfaction_score CHECK (satisfaction_score >= 0 AND satisfaction_score <= 5),
    CONSTRAINT chk_risk_score CHECK (risk_score >= 0 AND risk_score <= 1),
    CONSTRAINT chk_email_format_customers CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$')
) PARTITION BY HASH (tenant_id);

-- Create customer partitions for performance
CREATE TABLE customers_p0 PARTITION OF customers FOR VALUES WITH (MODULUS 4, REMAINDER 0);
CREATE TABLE customers_p1 PARTITION OF customers FOR VALUES WITH (MODULUS 4, REMAINDER 1);
CREATE TABLE customers_p2 PARTITION OF customers FOR VALUES WITH (MODULUS 4, REMAINDER 2);
CREATE TABLE customers_p3 PARTITION OF customers FOR VALUES WITH (MODULUS 4, REMAINDER 3);

-- Tickets table with advanced indexing
CREATE TABLE tickets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    ticket_number SERIAL UNIQUE,
    title VARCHAR(500) NOT NULL,
    description TEXT NOT NULL,
    status ticket_status DEFAULT 'open',
    priority ticket_priority DEFAULT 'medium',
    category VARCHAR(100),
    subcategory VARCHAR(100),
    customer_id UUID NOT NULL REFERENCES customers(id),
    assigned_to UUID REFERENCES external_users(id),
    created_by UUID REFERENCES external_users(id),
    resolved_by UUID REFERENCES external_users(id),
    escalated_to UUID REFERENCES external_users(id),
    source VARCHAR(50) DEFAULT 'web', -- web, email, phone, chat, api
    channel VARCHAR(50),
    tags TEXT[],
    estimated_hours DECIMAL(5,2),
    actual_hours DECIMAL(5,2),
    due_date TIMESTAMPTZ,
    first_response_at TIMESTAMPTZ,
    resolved_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ,
    satisfaction_rating INTEGER CHECK (satisfaction_rating >= 1 AND satisfaction_rating <= 5),
    satisfaction_comment TEXT,
    custom_fields JSONB DEFAULT '{}',
    search_vector tsvector,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ticket activities for audit trail
CREATE TABLE ticket_activities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
    user_id UUID REFERENCES external_users(id),
    action VARCHAR(100) NOT NULL,
    details TEXT,
    field_changes JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Conversations for chat/messaging
CREATE TABLE conversations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    ticket_id UUID REFERENCES tickets(id),
    customer_id UUID NOT NULL REFERENCES customers(id),
    assigned_to UUID REFERENCES external_users(id),
    channel VARCHAR(50) NOT NULL, -- chat, email, sms, whatsapp
    status VARCHAR(50) DEFAULT 'active',
    priority INTEGER DEFAULT 0,
    last_message_at TIMESTAMPTZ,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Messages within conversations
CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_id UUID REFERENCES external_users(id),
    sender_type VARCHAR(20) NOT NULL, -- user, customer, system, bot
    content TEXT NOT NULL,
    content_type VARCHAR(50) DEFAULT 'text', -- text, image, file, audio
    attachments JSONB,
    is_private BOOLEAN DEFAULT false,
    is_internal BOOLEAN DEFAULT false,
    sentiment_score DECIMAL(3,2),
    ai_generated BOOLEAN DEFAULT false,
    read_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Knowledge base articles
CREATE TABLE knowledge_articles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(500) NOT NULL,
    content TEXT NOT NULL,
    summary TEXT,
    category VARCHAR(100),
    tags TEXT[],
    author_id UUID NOT NULL REFERENCES external_users(id),
    status VARCHAR(50) DEFAULT 'draft',
    visibility VARCHAR(50) DEFAULT 'internal', -- internal, public, customer
    view_count INTEGER DEFAULT 0,
    helpful_count INTEGER DEFAULT 0,
    not_helpful_count INTEGER DEFAULT 0,
    last_reviewed_at TIMESTAMPTZ,
    search_vector tsvector,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- CRM Contacts
CREATE TABLE crm_contacts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    first_name VARCHAR(255) NOT NULL,
    last_name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE,
    phone VARCHAR(50),
    company VARCHAR(255),
    job_title VARCHAR(255),
    contact_type contact_type DEFAULT 'lead',
    lead_score INTEGER DEFAULT 0,
    lifecycle_stage VARCHAR(50),
    lead_source VARCHAR(100),
    assigned_to UUID REFERENCES external_users(id),
    last_contacted TIMESTAMPTZ,
    next_follow_up TIMESTAMPTZ,
    notes TEXT,
    social_profiles JSONB,
    custom_fields JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Marketing campaigns
CREATE TABLE marketing_campaigns (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    type VARCHAR(50) NOT NULL, -- email, sms, social, web
    status campaign_status DEFAULT 'draft',
    target_audience JSONB,
    content JSONB,
    schedule_at TIMESTAMPTZ,
    sent_at TIMESTAMPTZ,
    created_by UUID NOT NULL REFERENCES external_users(id),
    metrics JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Campaign recipients
CREATE TABLE campaign_recipients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    campaign_id UUID NOT NULL REFERENCES marketing_campaigns(id) ON DELETE CASCADE,
    contact_id UUID NOT NULL REFERENCES crm_contacts(id),
    status VARCHAR(50) DEFAULT 'pending', -- pending, sent, delivered, opened, clicked, bounced
    sent_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    opened_at TIMESTAMPTZ,
    clicked_at TIMESTAMPTZ,
    bounced_at TIMESTAMPTZ,
    unsubscribed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- AI insights and predictions
CREATE TABLE ai_insights (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    type VARCHAR(100) NOT NULL, -- churn_prediction, sentiment_analysis, workload_optimization
    entity_type VARCHAR(50), -- customer, ticket, agent
    entity_id UUID,
    confidence_score DECIMAL(5,4),
    prediction JSONB,
    features_used JSONB,
    model_version VARCHAR(50),
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Automation workflows
CREATE TABLE automation_workflows (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    trigger_type VARCHAR(100) NOT NULL,
    trigger_conditions JSONB NOT NULL,
    actions JSONB NOT NULL,
    active BOOLEAN DEFAULT true,
    execution_count INTEGER DEFAULT 0,
    last_executed TIMESTAMPTZ,
    created_by UUID NOT NULL REFERENCES external_users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Workflow executions log
CREATE TABLE workflow_executions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workflow_id UUID NOT NULL REFERENCES automation_workflows(id),
    trigger_data JSONB,
    execution_result JSONB,
    status VARCHAR(50) NOT NULL, -- success, failed, partial
    error_message TEXT,
    execution_time_ms INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- System settings and configurations
CREATE TABLE system_settings (
    key VARCHAR(255) PRIMARY KEY,
    value JSONB NOT NULL,
    category VARCHAR(100),
    description TEXT,
    is_sensitive BOOLEAN DEFAULT false,
    updated_by UUID REFERENCES external_users(id),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Audit log for all system changes
CREATE TABLE audit_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    table_name VARCHAR(100) NOT NULL,
    record_id UUID NOT NULL,
    action VARCHAR(20) NOT NULL, -- INSERT, UPDATE, DELETE
    old_values JSONB,
    new_values JSONB,
    changed_by UUID REFERENCES external_users(id),
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Performance metrics
CREATE TABLE performance_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    metric_name VARCHAR(100) NOT NULL,
    metric_value DECIMAL(15,4) NOT NULL,
    dimensions JSONB,
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for optimal performance
CREATE INDEX idx_tickets_status ON tickets(status);
CREATE INDEX idx_tickets_priority ON tickets(priority);
CREATE INDEX idx_tickets_assigned_to ON tickets(assigned_to);
CREATE INDEX idx_tickets_customer_id ON tickets(customer_id);
CREATE INDEX idx_tickets_created_at ON tickets(created_at);
CREATE INDEX idx_tickets_search_vector ON tickets USING GIN(search_vector);
CREATE INDEX idx_tickets_tags ON tickets USING GIN(tags);
CREATE INDEX idx_tickets_custom_fields ON tickets USING GIN(custom_fields);

CREATE INDEX idx_customers_email ON customers(email);
CREATE INDEX idx_customers_company ON customers(company);
CREATE INDEX idx_customers_status ON customers(status);
CREATE INDEX idx_customers_tier ON customers(tier);

CREATE INDEX idx_external_users_email ON external_users(email);
CREATE INDEX idx_external_users_role ON external_users(role);
CREATE INDEX idx_external_users_active ON external_users(active);

CREATE INDEX idx_ticket_activities_ticket_id ON ticket_activities(ticket_id);
CREATE INDEX idx_ticket_activities_created_at ON ticket_activities(created_at);

CREATE INDEX idx_conversations_customer_id ON conversations(customer_id);
CREATE INDEX idx_conversations_assigned_to ON conversations(assigned_to);
CREATE INDEX idx_conversations_status ON conversations(status);

CREATE INDEX idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX idx_messages_created_at ON messages(created_at);
CREATE INDEX idx_messages_sender_id ON messages(sender_id);

CREATE INDEX idx_knowledge_articles_search_vector ON knowledge_articles USING GIN(search_vector);
CREATE INDEX idx_knowledge_articles_category ON knowledge_articles(category);
CREATE INDEX idx_knowledge_articles_status ON knowledge_articles(status);

CREATE INDEX idx_crm_contacts_email ON crm_contacts(email);
CREATE INDEX idx_crm_contacts_company ON crm_contacts(company);
CREATE INDEX idx_crm_contacts_assigned_to ON crm_contacts(assigned_to);
CREATE INDEX idx_crm_contacts_contact_type ON crm_contacts(contact_type);

CREATE INDEX idx_ai_insights_entity ON ai_insights(entity_type, entity_id);
CREATE INDEX idx_ai_insights_type ON ai_insights(type);
CREATE INDEX idx_ai_insights_expires_at ON ai_insights(expires_at);

CREATE INDEX idx_performance_metrics_name_timestamp ON performance_metrics(metric_name, timestamp);

-- Full-text search indexes
CREATE INDEX idx_tickets_fulltext ON tickets USING GIN(to_tsvector('english', title || ' ' || description));
CREATE INDEX idx_knowledge_fulltext ON knowledge_articles USING GIN(to_tsvector('english', title || ' ' || content));

-- Composite indexes for common queries
CREATE INDEX idx_tickets_status_priority ON tickets(status, priority);
CREATE INDEX idx_tickets_assigned_created ON tickets(assigned_to, created_at);
CREATE INDEX idx_conversations_customer_status ON conversations(customer_id, status);

-- Triggers for updated_at timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_external_users_updated_at BEFORE UPDATE ON external_users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_customers_updated_at BEFORE UPDATE ON customers FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_tickets_updated_at BEFORE UPDATE ON tickets FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_conversations_updated_at BEFORE UPDATE ON conversations FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_knowledge_articles_updated_at BEFORE UPDATE ON knowledge_articles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_crm_contacts_updated_at BEFORE UPDATE ON crm_contacts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_marketing_campaigns_updated_at BEFORE UPDATE ON marketing_campaigns FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Trigger for search vector updates
CREATE OR REPLACE FUNCTION update_ticket_search_vector()
RETURNS TRIGGER AS $$
BEGIN
    NEW.search_vector := to_tsvector('english', COALESCE(NEW.title, '') || ' ' || COALESCE(NEW.description, ''));
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_ticket_search_vector_trigger
    BEFORE INSERT OR UPDATE ON tickets
    FOR EACH ROW EXECUTE FUNCTION update_ticket_search_vector();

CREATE OR REPLACE FUNCTION update_knowledge_search_vector()
RETURNS TRIGGER AS $$
BEGIN
    NEW.search_vector := to_tsvector('english', COALESCE(NEW.title, '') || ' ' || COALESCE(NEW.content, ''));
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_knowledge_search_vector_trigger
    BEFORE INSERT OR UPDATE ON knowledge_articles
    FOR EACH ROW EXECUTE FUNCTION update_knowledge_search_vector();

-- Function to sync Supabase auth users to local external_users table
CREATE OR REPLACE FUNCTION sync_supabase_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO external_users (id, email, name, active, created_at, updated_at)
    VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'name', NEW.email), true, NOW(), NOW())
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        name = COALESCE(EXCLUDED.name, external_users.name),
        updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to get current user ID from session context
CREATE OR REPLACE FUNCTION get_current_user_id()
RETURNS UUID AS $$
BEGIN
    RETURN current_setting('app.current_user_id', true)::UUID;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Views for common queries
CREATE VIEW ticket_summary AS
SELECT
    t.id,
    t.ticket_number,
    t.title,
    t.status,
    t.priority,
    t.category,
    c.name as customer_name,
    c.email as customer_email,
    u.name as assigned_to_name,
    t.created_at,
    t.updated_at,
    CASE
        WHEN t.resolved_at IS NOT NULL THEN
            EXTRACT(EPOCH FROM (t.resolved_at - t.created_at))/3600
        ELSE NULL
    END as resolution_time_hours
FROM tickets t
LEFT JOIN customers c ON t.customer_id = c.id
LEFT JOIN external_users u ON t.assigned_to = u.id;

CREATE VIEW agent_performance AS
SELECT
    u.id,
    u.name,
    u.email,
    COUNT(t.id) as total_tickets,
    COUNT(t.id) FILTER (WHERE t.status = 'resolved') as resolved_tickets,
    AVG(EXTRACT(EPOCH FROM (t.resolved_at - t.created_at))/3600) as avg_resolution_time,
    AVG(t.satisfaction_rating) as avg_satisfaction
FROM external_users u
LEFT JOIN tickets t ON u.id = t.assigned_to
WHERE u.role = 'agent' AND u.active = true
GROUP BY u.id, u.name, u.email;

-- Functions for analytics
CREATE OR REPLACE FUNCTION get_ticket_metrics(start_date DATE, end_date DATE)
RETURNS TABLE (
    total_tickets BIGINT,
    open_tickets BIGINT,
    resolved_tickets BIGINT,
    avg_resolution_time NUMERIC,
    avg_satisfaction NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        COUNT(*) as total_tickets,
        COUNT(*) FILTER (WHERE status = 'open') as open_tickets,
        COUNT(*) FILTER (WHERE status = 'resolved') as resolved_tickets,
        AVG(EXTRACT(EPOCH FROM (resolved_at - created_at))/3600) as avg_resolution_time,
        AVG(satisfaction_rating) as avg_satisfaction
    FROM tickets
    WHERE created_at::DATE BETWEEN start_date AND end_date;
END;
$$ LANGUAGE plpgsql;

-- Initial data
INSERT INTO system_settings (key, value, category, description) VALUES
('app.name', '"FixiDesk"', 'general', 'Application name'),
('app.version', '"2.0.0"', 'general', 'Application version'),
('security.session_timeout', '86400', 'security', 'Session timeout in seconds'),
('security.max_login_attempts', '5', 'security', 'Maximum failed login attempts'),
('notifications.email_enabled', 'true', 'notifications', 'Enable email notifications'),
('ai.sentiment_analysis_enabled', 'true', 'ai', 'Enable sentiment analysis'),
('ai.auto_assignment_enabled', 'true', 'ai', 'Enable automatic ticket assignment');

-- Notice: No admin user created here as users come from Supabase auth

COMMIT;
