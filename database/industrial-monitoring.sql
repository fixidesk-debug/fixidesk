-- =====================================================
-- INDUSTRIAL-GRADE MONITORING AND ALERTING SYSTEM
-- =====================================================

-- Monitoring schema tables
CREATE TABLE monitoring.system_health (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    metric_name VARCHAR(100) NOT NULL,
    metric_value DECIMAL(15,4) NOT NULL,
    threshold_warning DECIMAL(15,4),
    threshold_critical DECIMAL(15,4),
    status VARCHAR(20) DEFAULT 'normal', -- normal, warning, critical
    dimensions JSONB DEFAULT '{}',
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Database performance metrics
CREATE TABLE monitoring.db_performance (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    query_id BIGINT,
    query_text TEXT,
    calls BIGINT,
    total_time DOUBLE PRECISION,
    mean_time DOUBLE PRECISION,
    rows BIGINT,
    hit_percent DOUBLE PRECISION,
    timestamp TIMESTAMPTZ DEFAULT NOW()
);

-- Connection monitoring
CREATE TABLE monitoring.connection_stats (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    active_connections INTEGER,
    idle_connections INTEGER,
    max_connections INTEGER,
    connection_utilization DECIMAL(5,2),
    timestamp TIMESTAMPTZ DEFAULT NOW()
);

-- Disk usage monitoring
CREATE TABLE monitoring.disk_usage (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    database_name VARCHAR(100),
    table_name VARCHAR(100),
    size_bytes BIGINT,
    size_pretty TEXT,
    timestamp TIMESTAMPTZ DEFAULT NOW()
);

-- Alert definitions
CREATE TABLE monitoring.alert_rules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    metric_name VARCHAR(100) NOT NULL,
    condition VARCHAR(20) NOT NULL, -- gt, lt, eq, ne
    threshold_value DECIMAL(15,4) NOT NULL,
    severity VARCHAR(20) DEFAULT 'warning', -- info, warning, critical
    enabled BOOLEAN DEFAULT true,
    notification_channels JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Alert history
CREATE TABLE monitoring.alert_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    rule_id UUID NOT NULL REFERENCES monitoring.alert_rules(id),
    metric_value DECIMAL(15,4),
    severity VARCHAR(20),
    message TEXT,
    acknowledged BOOLEAN DEFAULT false,
    acknowledged_by UUID,
    acknowledged_at TIMESTAMPTZ,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- MONITORING FUNCTIONS
-- =====================================================

-- Function to collect system health metrics
CREATE OR REPLACE FUNCTION monitoring.collect_system_metrics()
RETURNS VOID AS $$
DECLARE
    db_size BIGINT;
    active_conns INTEGER;
    cache_hit_ratio DECIMAL(5,2);
    slow_queries INTEGER;
BEGIN
    -- Database size
    SELECT pg_database_size(current_database()) INTO db_size;
    INSERT INTO monitoring.system_health (metric_name, metric_value)
    VALUES ('database_size_bytes', db_size);
    
    -- Active connections
    SELECT count(*) FROM pg_stat_activity WHERE state = 'active' INTO active_conns;
    INSERT INTO monitoring.system_health (metric_name, metric_value)
    VALUES ('active_connections', active_conns);
    
    -- Cache hit ratio
    SELECT 
        CASE WHEN (blks_hit + blks_read) = 0 THEN 100
        ELSE round((blks_hit::decimal / (blks_hit + blks_read)) * 100, 2)
        END
    FROM pg_stat_database WHERE datname = current_database() INTO cache_hit_ratio;
    
    INSERT INTO monitoring.system_health (metric_name, metric_value)
    VALUES ('cache_hit_ratio', cache_hit_ratio);
    
    -- Slow queries (queries taking more than 1 second)
    SELECT count(*) FROM pg_stat_statements 
    WHERE mean_time > 1000 INTO slow_queries;
    
    INSERT INTO monitoring.system_health (metric_name, metric_value)
    VALUES ('slow_queries_count', slow_queries);
    
END;
$$ LANGUAGE plpgsql;

-- Function to check alert conditions
CREATE OR REPLACE FUNCTION monitoring.check_alerts()
RETURNS VOID AS $$
DECLARE
    rule_rec RECORD;
    metric_val DECIMAL(15,4);
    alert_triggered BOOLEAN;
BEGIN
    FOR rule_rec IN SELECT * FROM monitoring.alert_rules WHERE enabled = true LOOP
        -- Get latest metric value
        SELECT metric_value INTO metric_val
        FROM monitoring.system_health
        WHERE metric_name = rule_rec.metric_name
        ORDER BY timestamp DESC
        LIMIT 1;
        
        IF metric_val IS NOT NULL THEN
            alert_triggered := false;
            
            CASE rule_rec.condition
                WHEN 'gt' THEN
                    IF metric_val > rule_rec.threshold_value THEN
                        alert_triggered := true;
                    END IF;
                WHEN 'lt' THEN
                    IF metric_val < rule_rec.threshold_value THEN
                        alert_triggered := true;
                    END IF;
                WHEN 'eq' THEN
                    IF metric_val = rule_rec.threshold_value THEN
                        alert_triggered := true;
                    END IF;
                WHEN 'ne' THEN
                    IF metric_val != rule_rec.threshold_value THEN
                        alert_triggered := true;
                    END IF;
            END CASE;
            
            IF alert_triggered THEN
                INSERT INTO monitoring.alert_history (rule_id, metric_value, severity, message)
                VALUES (
                    rule_rec.id,
                    metric_val,
                    rule_rec.severity,
                    format('Alert: %s %s %s (current: %s)', 
                           rule_rec.metric_name, 
                           rule_rec.condition, 
                           rule_rec.threshold_value, 
                           metric_val)
                );
            END IF;
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Function to get database health summary
CREATE OR REPLACE FUNCTION monitoring.get_health_summary()
RETURNS TABLE (
    metric_name TEXT,
    current_value DECIMAL(15,4),
    status TEXT,
    last_updated TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT DISTINCT ON (sh.metric_name)
        sh.metric_name::TEXT,
        sh.metric_value,
        sh.status::TEXT,
        sh.timestamp
    FROM monitoring.system_health sh
    ORDER BY sh.metric_name, sh.timestamp DESC;
END;
$$ LANGUAGE plpgsql;
