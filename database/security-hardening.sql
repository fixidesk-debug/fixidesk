-- =====================================================
-- SECURITY HARDENING AND ENCRYPTION
-- =====================================================

-- Security audit table
CREATE TABLE security.audit_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID,
    user_id UUID,
    session_id VARCHAR(255),
    action audit_action NOT NULL,
    resource_type VARCHAR(100),
    resource_id UUID,
    ip_address INET,
    user_agent TEXT,
    request_data JSONB,
    response_status INTEGER,
    risk_score DECIMAL(3,2),
    geolocation JSONB,
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    
    CONSTRAINT chk_risk_score CHECK (risk_score >= 0 AND risk_score <= 1)
);

-- Session management
CREATE TABLE security.user_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES external_users(id) ON DELETE CASCADE,
    session_token VARCHAR(255) UNIQUE NOT NULL,
    refresh_token VARCHAR(255) UNIQUE,
    ip_address INET,
    user_agent TEXT,
    is_active BOOLEAN DEFAULT true,
    last_activity TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    
    CONSTRAINT chk_session_expiry CHECK (expires_at > created_at)
);

-- Failed login attempts tracking
CREATE TABLE security.failed_logins (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) NOT NULL,
    ip_address INET NOT NULL,
    user_agent TEXT,
    failure_reason VARCHAR(100),
    attempt_count INTEGER DEFAULT 1,
    first_attempt TIMESTAMPTZ DEFAULT NOW(),
    last_attempt TIMESTAMPTZ DEFAULT NOW(),
    blocked_until TIMESTAMPTZ,
    
    CONSTRAINT uk_failed_logins_email_ip UNIQUE (email, ip_address)
);

-- Data encryption keys
CREATE TABLE security.encryption_keys (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    key_name VARCHAR(100) NOT NULL,
    key_type VARCHAR(50) NOT NULL, -- aes256, rsa2048, etc.
    encrypted_key BYTEA NOT NULL,
    key_hash VARCHAR(255) NOT NULL,
    is_active BOOLEAN DEFAULT true,
    rotation_date TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    
    CONSTRAINT uk_encryption_keys_tenant_name UNIQUE (tenant_id, key_name)
);

-- =====================================================
-- SECURITY FUNCTIONS
-- =====================================================

-- Function to encrypt sensitive data
CREATE OR REPLACE FUNCTION security.encrypt_data(
    p_data TEXT,
    p_tenant_id UUID,
    p_key_name VARCHAR(100) DEFAULT 'default'
)
RETURNS BYTEA AS $$
DECLARE
    encryption_key BYTEA;
BEGIN
    -- Get encryption key for tenant
    SELECT encrypted_key INTO encryption_key
    FROM security.encryption_keys
    WHERE tenant_id = p_tenant_id
      AND key_name = p_key_name
      AND is_active = true;
    
    IF encryption_key IS NULL THEN
        RAISE EXCEPTION 'Encryption key not found for tenant: %', p_tenant_id;
    END IF;
    
    -- Encrypt data using pgcrypto
    RETURN pgp_sym_encrypt(p_data, encode(encryption_key, 'hex'));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to decrypt sensitive data
CREATE OR REPLACE FUNCTION security.decrypt_data(
    p_encrypted_data BYTEA,
    p_tenant_id UUID,
    p_key_name VARCHAR(100) DEFAULT 'default'
)
RETURNS TEXT AS $$
DECLARE
    encryption_key BYTEA;
BEGIN
    -- Get encryption key for tenant
    SELECT encrypted_key INTO encryption_key
    FROM security.encryption_keys
    WHERE tenant_id = p_tenant_id
      AND key_name = p_key_name
      AND is_active = true;
    
    IF encryption_key IS NULL THEN
        RAISE EXCEPTION 'Encryption key not found for tenant: %', p_tenant_id;
    END IF;
    
    -- Decrypt data using pgcrypto
    RETURN pgp_sym_decrypt(p_encrypted_data, encode(encryption_key, 'hex'));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to log security events
CREATE OR REPLACE FUNCTION security.log_audit_event(
    p_tenant_id UUID,
    p_user_id UUID,
    p_action audit_action,
    p_resource_type VARCHAR(100),
    p_resource_id UUID DEFAULT NULL,
    p_ip_address INET DEFAULT NULL,
    p_user_agent TEXT DEFAULT NULL,
    p_request_data JSONB DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    audit_id UUID;
    calculated_risk_score DECIMAL(3,2) := 0.0;
BEGIN
    -- Calculate risk score based on action and context
    CASE p_action
        WHEN 'DELETE' THEN calculated_risk_score := 0.8;
        WHEN 'EXPORT' THEN calculated_risk_score := 0.6;
        WHEN 'LOGIN' THEN calculated_risk_score := 0.2;
        WHEN 'UPDATE' THEN calculated_risk_score := 0.3;
        ELSE calculated_risk_score := 0.1;
    END CASE;
    
    -- Insert audit log entry
    INSERT INTO security.audit_log (
        tenant_id, user_id, action, resource_type, resource_id,
        ip_address, user_agent, request_data, risk_score
    ) VALUES (
        p_tenant_id, p_user_id, p_action, p_resource_type, p_resource_id,
        p_ip_address, p_user_agent, p_request_data, calculated_risk_score
    ) RETURNING id INTO audit_id;
    
    RETURN audit_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check for suspicious activity
CREATE OR REPLACE FUNCTION security.detect_suspicious_activity(
    p_user_id UUID,
    p_time_window INTERVAL DEFAULT '1 hour'
)
RETURNS TABLE (
    alert_type TEXT,
    alert_message TEXT,
    risk_level TEXT,
    event_count BIGINT
) AS $$
BEGIN
    -- Multiple failed logins
    RETURN QUERY
    SELECT 
        'multiple_failed_logins'::TEXT,
        'Multiple failed login attempts detected'::TEXT,
        'high'::TEXT,
        COUNT(*)
    FROM security.failed_logins fl
    JOIN external_users eu ON fl.email = eu.email
    WHERE eu.id = p_user_id
      AND fl.last_attempt > NOW() - p_time_window
      AND fl.attempt_count >= 5
    GROUP BY fl.email
    HAVING COUNT(*) > 0;
    
    -- Unusual access patterns
    RETURN QUERY
    SELECT 
        'unusual_access_pattern'::TEXT,
        'Unusual access pattern detected'::TEXT,
        'medium'::TEXT,
        COUNT(DISTINCT ip_address)
    FROM security.audit_log
    WHERE user_id = p_user_id
      AND timestamp > NOW() - p_time_window
    GROUP BY user_id
    HAVING COUNT(DISTINCT ip_address) > 5;
    
    -- High-risk actions
    RETURN QUERY
    SELECT 
        'high_risk_actions'::TEXT,
        'Multiple high-risk actions detected'::TEXT,
        'high'::TEXT,
        COUNT(*)
    FROM security.audit_log
    WHERE user_id = p_user_id
      AND timestamp > NOW() - p_time_window
      AND risk_score > 0.7
    GROUP BY user_id
    HAVING COUNT(*) > 3;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- ROW LEVEL SECURITY POLICIES
-- =====================================================

-- Enable RLS on sensitive tables
ALTER TABLE external_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;

-- Policy for tenant isolation
CREATE POLICY tenant_isolation_external_users ON external_users
    FOR ALL TO fixidesk_app
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

CREATE POLICY tenant_isolation_customers ON customers
    FOR ALL TO fixidesk_app
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

-- Policy for user data access
CREATE POLICY user_data_access ON external_users
    FOR SELECT TO fixidesk_app
    USING (
        id = current_setting('app.current_user_id')::UUID 
        OR 
        current_setting('app.current_user_role') IN ('admin', 'super_admin')
    );

-- =====================================================
-- SECURITY TRIGGERS
-- =====================================================

-- Trigger to automatically log data changes
CREATE OR REPLACE FUNCTION security.audit_trigger()
RETURNS TRIGGER AS $$
DECLARE
    audit_data JSONB;
BEGIN
    -- Skip audit for audit tables themselves
    IF TG_TABLE_SCHEMA = 'security' THEN
        RETURN COALESCE(NEW, OLD);
    END IF;
    
    -- Build audit data
    audit_data := jsonb_build_object(
        'table_name', TG_TABLE_NAME,
        'operation', TG_OP,
        'old_values', CASE WHEN TG_OP != 'INSERT' THEN row_to_json(OLD) ELSE NULL END,
        'new_values', CASE WHEN TG_OP != 'DELETE' THEN row_to_json(NEW) ELSE NULL END
    );
    
    -- Insert audit record
    INSERT INTO security.audit_log (
        action, resource_type, request_data
    ) VALUES (
        TG_OP::audit_action, TG_TABLE_NAME, audit_data
    );
    
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Apply audit trigger to sensitive tables
CREATE TRIGGER audit_external_users
    AFTER INSERT OR UPDATE OR DELETE ON external_users
    FOR EACH ROW EXECUTE FUNCTION security.audit_trigger();

CREATE TRIGGER audit_customers
    AFTER INSERT OR UPDATE OR DELETE ON customers
    FOR EACH ROW EXECUTE FUNCTION security.audit_trigger();
