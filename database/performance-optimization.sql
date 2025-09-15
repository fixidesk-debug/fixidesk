-- =====================================================
-- ADVANCED PERFORMANCE OPTIMIZATION
-- =====================================================

-- Performance monitoring views
CREATE VIEW analytics.query_performance AS
SELECT 
    query,
    calls,
    total_time,
    mean_time,
    stddev_time,
    rows,
    100.0 * shared_blks_hit / nullif(shared_blks_hit + shared_blks_read, 0) AS hit_percent
FROM pg_stat_statements 
ORDER BY mean_time DESC;

-- Table bloat monitoring
CREATE VIEW analytics.table_bloat AS
SELECT 
    schemaname,
    tablename,
    attname,
    n_distinct,
    correlation,
    most_common_vals,
    most_common_freqs
FROM pg_stats
WHERE schemaname NOT IN ('information_schema', 'pg_catalog');

-- Index usage statistics
CREATE VIEW analytics.index_usage AS
SELECT 
    schemaname,
    tablename,
    indexname,
    idx_tup_read,
    idx_tup_fetch,
    CASE WHEN idx_tup_read > 0 
         THEN (idx_tup_fetch::float / idx_tup_read::float * 100)::decimal(5,2)
         ELSE 0 
    END AS index_hit_rate
FROM pg_stat_user_indexes
ORDER BY idx_tup_read DESC;

-- =====================================================
-- ADVANCED INDEXING STRATEGIES
-- =====================================================

-- Composite indexes for common query patterns
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tickets_tenant_status_priority 
ON tickets (tenant_id, status, priority) WHERE deleted_at IS NULL;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tickets_tenant_assigned_created 
ON tickets (tenant_id, assigned_to, created_at) WHERE deleted_at IS NULL;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_customers_tenant_tier_value 
ON customers (tenant_id, tier, lifetime_value DESC) WHERE deleted_at IS NULL;

-- Partial indexes for active records
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_external_users_active_tenant 
ON external_users (tenant_id, role) WHERE active = true AND deleted_at IS NULL;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tickets_open_priority 
ON tickets (priority, created_at) WHERE status IN ('open', 'in_progress') AND deleted_at IS NULL;

-- GIN indexes for JSONB and array columns
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_customers_custom_fields_gin 
ON customers USING GIN (custom_fields) WHERE deleted_at IS NULL;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_customers_tags_gin 
ON customers USING GIN (tags) WHERE deleted_at IS NULL;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_external_users_preferences_gin 
ON external_users USING GIN (preferences) WHERE deleted_at IS NULL;

-- Full-text search indexes with custom configurations
CREATE TEXT SEARCH CONFIGURATION fixidesk_search (COPY = english);
ALTER TEXT SEARCH CONFIGURATION fixidesk_search 
ALTER MAPPING FOR asciiword, asciihword, hword_asciipart, word, hword, hword_part 
WITH simple;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tickets_fulltext_custom 
ON tickets USING GIN (to_tsvector('fixidesk_search', title || ' ' || description)) 
WHERE deleted_at IS NULL;

-- =====================================================
-- PERFORMANCE OPTIMIZATION FUNCTIONS
-- =====================================================

-- Function to analyze and recommend indexes
CREATE OR REPLACE FUNCTION analytics.analyze_missing_indexes()
RETURNS TABLE (
    table_name TEXT,
    column_names TEXT,
    seq_scans BIGINT,
    seq_tup_read BIGINT,
    recommendation TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        st.relname::TEXT,
        array_to_string(array_agg(DISTINCT a.attname), ', ')::TEXT,
        st.seq_scan,
        st.seq_tup_read,
        CASE 
            WHEN st.seq_scan > 1000 AND st.seq_tup_read > 100000 THEN 
                'HIGH PRIORITY: Consider adding index on frequently scanned columns'
            WHEN st.seq_scan > 100 AND st.seq_tup_read > 10000 THEN 
                'MEDIUM PRIORITY: Index may improve performance'
            ELSE 'LOW PRIORITY: Monitor for future optimization'
        END::TEXT
    FROM pg_stat_user_tables st
    JOIN pg_class c ON c.oid = st.relid
    JOIN pg_attribute a ON a.attrelid = c.oid
    WHERE st.seq_scan > 10
      AND a.attnum > 0
      AND NOT a.attisdropped
    GROUP BY st.relname, st.seq_scan, st.seq_tup_read
    ORDER BY st.seq_scan DESC, st.seq_tup_read DESC;
END;
$$ LANGUAGE plpgsql;

-- Function to optimize table statistics
CREATE OR REPLACE FUNCTION analytics.update_table_statistics()
RETURNS VOID AS $$
DECLARE
    table_rec RECORD;
BEGIN
    -- Update statistics for all user tables
    FOR table_rec IN 
        SELECT schemaname, tablename 
        FROM pg_tables 
        WHERE schemaname NOT IN ('information_schema', 'pg_catalog', 'pg_toast')
    LOOP
        EXECUTE format('ANALYZE %I.%I', table_rec.schemaname, table_rec.tablename);
    END LOOP;
    
    -- Log statistics update
    INSERT INTO monitoring.system_health (metric_name, metric_value)
    VALUES ('statistics_updated', 1);
END;
$$ LANGUAGE plpgsql;

-- Function to identify slow queries
CREATE OR REPLACE FUNCTION analytics.identify_slow_queries(
    p_min_duration_ms NUMERIC DEFAULT 1000
)
RETURNS TABLE (
    query_text TEXT,
    calls BIGINT,
    total_time_ms NUMERIC,
    mean_time_ms NUMERIC,
    hit_percent NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        pss.query::TEXT,
        pss.calls,
        round(pss.total_time::numeric, 2),
        round(pss.mean_time::numeric, 2),
        round((100.0 * pss.shared_blks_hit / 
               nullif(pss.shared_blks_hit + pss.shared_blks_read, 0))::numeric, 2)
    FROM pg_stat_statements pss
    WHERE pss.mean_time > p_min_duration_ms
    ORDER BY pss.mean_time DESC
    LIMIT 20;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- CONNECTION POOLING OPTIMIZATION
-- =====================================================

-- Function to monitor connection usage
CREATE OR REPLACE FUNCTION monitoring.get_connection_stats()
RETURNS TABLE (
    total_connections INTEGER,
    active_connections INTEGER,
    idle_connections INTEGER,
    idle_in_transaction INTEGER,
    max_connections INTEGER,
    utilization_percent NUMERIC
) AS $$
DECLARE
    max_conn INTEGER;
BEGIN
    SELECT setting::INTEGER INTO max_conn FROM pg_settings WHERE name = 'max_connections';
    
    RETURN QUERY
    SELECT 
        COUNT(*)::INTEGER,
        COUNT(*) FILTER (WHERE state = 'active')::INTEGER,
        COUNT(*) FILTER (WHERE state = 'idle')::INTEGER,
        COUNT(*) FILTER (WHERE state = 'idle in transaction')::INTEGER,
        max_conn,
        round((COUNT(*)::NUMERIC / max_conn * 100), 2)
    FROM pg_stat_activity
    WHERE pid != pg_backend_pid();
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- VACUUM AND MAINTENANCE OPTIMIZATION
-- =====================================================

-- Function to perform intelligent vacuum
CREATE OR REPLACE FUNCTION maintenance.smart_vacuum()
RETURNS VOID AS $$
DECLARE
    table_rec RECORD;
    bloat_threshold NUMERIC := 20.0; -- 20% bloat threshold
BEGIN
    -- Vacuum tables with high bloat
    FOR table_rec IN
        SELECT 
            schemaname,
            tablename,
            n_dead_tup,
            n_live_tup,
            CASE WHEN n_live_tup > 0 
                 THEN (n_dead_tup::NUMERIC / n_live_tup * 100)
                 ELSE 0 
            END as bloat_percent
        FROM pg_stat_user_tables
        WHERE n_dead_tup > 1000
    LOOP
        IF table_rec.bloat_percent > bloat_threshold THEN
            EXECUTE format('VACUUM (ANALYZE) %I.%I', table_rec.schemaname, table_rec.tablename);
            
            -- Log vacuum operation
            INSERT INTO monitoring.system_health (metric_name, metric_value, dimensions)
            VALUES (
                'vacuum_executed',
                1,
                jsonb_build_object(
                    'table', table_rec.tablename,
                    'bloat_percent', table_rec.bloat_percent
                )
            );
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- AUTOMATED PERFORMANCE TUNING
-- =====================================================

-- Function to auto-tune database parameters
CREATE OR REPLACE FUNCTION maintenance.auto_tune_parameters()
RETURNS VOID AS $$
DECLARE
    total_memory BIGINT;
    shared_buffers_mb INTEGER;
    effective_cache_mb INTEGER;
BEGIN
    -- Get system memory (placeholder - would need actual system info)
    total_memory := 8 * 1024 * 1024 * 1024; -- 8GB default
    
    -- Calculate optimal shared_buffers (25% of RAM)
    shared_buffers_mb := (total_memory / 1024 / 1024 * 0.25)::INTEGER;
    
    -- Calculate effective_cache_size (75% of RAM)
    effective_cache_mb := (total_memory / 1024 / 1024 * 0.75)::INTEGER;
    
    -- Log recommendations
    INSERT INTO monitoring.system_health (metric_name, metric_value, dimensions)
    VALUES 
        ('recommended_shared_buffers_mb', shared_buffers_mb, jsonb_build_object('unit', 'MB')),
        ('recommended_effective_cache_size_mb', effective_cache_mb, jsonb_build_object('unit', 'MB'));
END;
$$ LANGUAGE plpgsql;
