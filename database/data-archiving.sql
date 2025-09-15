-- =====================================================
-- DATA ARCHIVING AND RETENTION POLICIES
-- =====================================================

-- Archive configuration table
CREATE TABLE archive.retention_policies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    table_name VARCHAR(100) NOT NULL,
    schema_name VARCHAR(100) NOT NULL DEFAULT 'public',
    retention_period INTERVAL NOT NULL,
    archive_after INTERVAL,
    delete_after INTERVAL,
    partition_column VARCHAR(100) DEFAULT 'created_at',
    is_active BOOLEAN DEFAULT true,
    last_run TIMESTAMPTZ,
    next_run TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    CONSTRAINT uk_retention_policies_table UNIQUE (schema_name, table_name)
);

-- Archive job execution log
CREATE TABLE archive.archive_jobs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    policy_id UUID NOT NULL REFERENCES archive.retention_policies(id),
    job_type VARCHAR(50) NOT NULL, -- archive, delete, cleanup
    records_processed BIGINT DEFAULT 0,
    records_archived BIGINT DEFAULT 0,
    records_deleted BIGINT DEFAULT 0,
    status VARCHAR(50) DEFAULT 'running', -- running, completed, failed
    started_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    error_message TEXT,
    execution_time_ms BIGINT,
    
    CONSTRAINT chk_archive_job_type CHECK (job_type IN ('archive', 'delete', 'cleanup'))
);

-- Archived data metadata
CREATE TABLE archive.archived_data (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    original_table VARCHAR(100) NOT NULL,
    original_schema VARCHAR(100) NOT NULL,
    archive_path TEXT NOT NULL,
    compression_type VARCHAR(50) DEFAULT 'gzip',
    record_count BIGINT NOT NULL,
    archive_size_bytes BIGINT,
    date_range_start TIMESTAMPTZ,
    date_range_end TIMESTAMPTZ,
    checksum VARCHAR(255),
    archived_at TIMESTAMPTZ DEFAULT NOW(),
    
    CONSTRAINT chk_record_count CHECK (record_count >= 0)
);

-- =====================================================
-- ARCHIVING FUNCTIONS
-- =====================================================

-- Function to create archive table structure
CREATE OR REPLACE FUNCTION archive.create_archive_table(
    p_source_schema VARCHAR(100),
    p_source_table VARCHAR(100)
)
RETURNS TEXT AS $$
DECLARE
    archive_table_name TEXT;
    create_sql TEXT;
BEGIN
    archive_table_name := 'archived_' || p_source_table || '_' || 
                         to_char(NOW(), 'YYYY_MM');
    
    -- Get table structure
    SELECT 'CREATE TABLE archive.' || archive_table_name || ' AS ' ||
           'SELECT * FROM ' || p_source_schema || '.' || p_source_table || 
           ' WHERE 1=0'
    INTO create_sql;
    
    -- Create archive table
    EXECUTE create_sql;
    
    -- Add archival metadata columns
    EXECUTE format('ALTER TABLE archive.%I ADD COLUMN archived_at TIMESTAMPTZ DEFAULT NOW()', 
                   archive_table_name);
    EXECUTE format('ALTER TABLE archive.%I ADD COLUMN archive_reason TEXT', 
                   archive_table_name);
    
    RETURN archive_table_name;
END;
$$ LANGUAGE plpgsql;

-- Function to archive old records
CREATE OR REPLACE FUNCTION archive.archive_old_records(
    p_policy_id UUID
)
RETURNS UUID AS $$
DECLARE
    policy_rec RECORD;
    job_id UUID;
    archive_table_name TEXT;
    cutoff_date TIMESTAMPTZ;
    records_archived BIGINT := 0;
    sql_command TEXT;
BEGIN
    -- Get policy details
    SELECT * INTO policy_rec FROM archive.retention_policies WHERE id = p_policy_id;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Retention policy not found: %', p_policy_id;
    END IF;
    
    -- Create job record
    INSERT INTO archive.archive_jobs (policy_id, job_type)
    VALUES (p_policy_id, 'archive')
    RETURNING id INTO job_id;
    
    -- Calculate cutoff date
    cutoff_date := NOW() - policy_rec.archive_after;
    
    -- Create archive table if needed
    archive_table_name := archive.create_archive_table(
        policy_rec.schema_name, 
        policy_rec.table_name
    );
    
    -- Move old records to archive
    sql_command := format(
        'WITH archived_records AS (
            DELETE FROM %I.%I 
            WHERE %I < %L AND deleted_at IS NULL
            RETURNING *
        )
        INSERT INTO archive.%I 
        SELECT *, NOW() as archived_at, ''retention_policy'' as archive_reason
        FROM archived_records',
        policy_rec.schema_name,
        policy_rec.table_name,
        policy_rec.partition_column,
        cutoff_date,
        archive_table_name
    );
    
    EXECUTE sql_command;
    GET DIAGNOSTICS records_archived = ROW_COUNT;
    
    -- Update job status
    UPDATE archive.archive_jobs
    SET records_archived = records_archived,
        status = 'completed',
        completed_at = NOW(),
        execution_time_ms = EXTRACT(EPOCH FROM (NOW() - started_at)) * 1000
    WHERE id = job_id;
    
    -- Update policy last run
    UPDATE archive.retention_policies
    SET last_run = NOW(),
        next_run = NOW() + INTERVAL '1 day'
    WHERE id = p_policy_id;
    
    RETURN job_id;
END;
$$ LANGUAGE plpgsql;

-- Function to permanently delete expired records
CREATE OR REPLACE FUNCTION archive.delete_expired_records(
    p_policy_id UUID
)
RETURNS UUID AS $$
DECLARE
    policy_rec RECORD;
    job_id UUID;
    cutoff_date TIMESTAMPTZ;
    records_deleted BIGINT := 0;
    sql_command TEXT;
BEGIN
    -- Get policy details
    SELECT * INTO policy_rec FROM archive.retention_policies WHERE id = p_policy_id;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Retention policy not found: %', p_policy_id;
    END IF;
    
    -- Create job record
    INSERT INTO archive.archive_jobs (policy_id, job_type)
    VALUES (p_policy_id, 'delete')
    RETURNING id INTO job_id;
    
    -- Calculate cutoff date for permanent deletion
    cutoff_date := NOW() - policy_rec.delete_after;
    
    -- Delete expired records
    sql_command := format(
        'DELETE FROM %I.%I WHERE %I < %L',
        policy_rec.schema_name,
        policy_rec.table_name,
        policy_rec.partition_column,
        cutoff_date
    );
    
    EXECUTE sql_command;
    GET DIAGNOSTICS records_deleted = ROW_COUNT;
    
    -- Update job status
    UPDATE archive.archive_jobs
    SET records_deleted = records_deleted,
        status = 'completed',
        completed_at = NOW(),
        execution_time_ms = EXTRACT(EPOCH FROM (NOW() - started_at)) * 1000
    WHERE id = job_id;
    
    RETURN job_id;
END;
$$ LANGUAGE plpgsql;

-- Function to run all active retention policies
CREATE OR REPLACE FUNCTION archive.run_retention_policies()
RETURNS VOID AS $$
DECLARE
    policy_rec RECORD;
    job_id UUID;
BEGIN
    FOR policy_rec IN 
        SELECT * FROM archive.retention_policies 
        WHERE is_active = true 
          AND (next_run IS NULL OR next_run <= NOW())
    LOOP
        BEGIN
            -- Archive old records if archive_after is set
            IF policy_rec.archive_after IS NOT NULL THEN
                SELECT archive.archive_old_records(policy_rec.id) INTO job_id;
            END IF;
            
            -- Delete expired records if delete_after is set
            IF policy_rec.delete_after IS NOT NULL THEN
                SELECT archive.delete_expired_records(policy_rec.id) INTO job_id;
            END IF;
            
        EXCEPTION WHEN OTHERS THEN
            -- Log error but continue with other policies
            INSERT INTO archive.archive_jobs (policy_id, job_type, status, error_message)
            VALUES (policy_rec.id, 'cleanup', 'failed', SQLERRM);
        END;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- DATA COMPRESSION AND EXPORT
-- =====================================================

-- Function to export archived data
CREATE OR REPLACE FUNCTION archive.export_archived_data(
    p_table_name VARCHAR(100),
    p_date_from TIMESTAMPTZ,
    p_date_to TIMESTAMPTZ,
    p_export_format VARCHAR(20) DEFAULT 'csv'
)
RETURNS TEXT AS $$
DECLARE
    export_path TEXT;
    export_filename TEXT;
    sql_command TEXT;
    record_count BIGINT;
BEGIN
    -- Generate export filename
    export_filename := format('%s_%s_to_%s.%s',
        p_table_name,
        to_char(p_date_from, 'YYYY-MM-DD'),
        to_char(p_date_to, 'YYYY-MM-DD'),
        p_export_format
    );
    
    export_path := '/var/backups/exports/' || export_filename;
    
    -- Export data based on format
    CASE p_export_format
        WHEN 'csv' THEN
            sql_command := format(
                'COPY (SELECT * FROM archive.archived_%s WHERE archived_at BETWEEN %L AND %L) TO %L WITH CSV HEADER',
                p_table_name, p_date_from, p_date_to, export_path
            );
        WHEN 'json' THEN
            sql_command := format(
                'COPY (SELECT row_to_json(t) FROM (SELECT * FROM archive.archived_%s WHERE archived_at BETWEEN %L AND %L) t) TO %L',
                p_table_name, p_date_from, p_date_to, export_path
            );
        ELSE
            RAISE EXCEPTION 'Unsupported export format: %', p_export_format;
    END CASE;
    
    EXECUTE sql_command;
    GET DIAGNOSTICS record_count = ROW_COUNT;
    
    -- Log export
    INSERT INTO archive.archived_data (
        original_table, original_schema, archive_path, 
        record_count, date_range_start, date_range_end
    ) VALUES (
        p_table_name, 'public', export_path,
        record_count, p_date_from, p_date_to
    );
    
    RETURN export_path;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- DEFAULT RETENTION POLICIES
-- =====================================================

-- Insert default retention policies
INSERT INTO archive.retention_policies (
    table_name, schema_name, retention_period, archive_after, delete_after
) VALUES 
    ('tickets', 'public', INTERVAL '2 years', INTERVAL '1 year', INTERVAL '7 years'),
    ('messages', 'public', INTERVAL '1 year', INTERVAL '6 months', INTERVAL '3 years'),
    ('audit_log', 'security', INTERVAL '3 years', INTERVAL '1 year', INTERVAL '10 years'),
    ('system_health', 'monitoring', INTERVAL '6 months', INTERVAL '3 months', INTERVAL '2 years'),
    ('performance_metrics', 'public', INTERVAL '1 year', INTERVAL '6 months', INTERVAL '3 years')
ON CONFLICT (schema_name, table_name) DO NOTHING;

-- =====================================================
-- AUTOMATED CLEANUP PROCEDURES
-- =====================================================

-- Function to cleanup temporary files and optimize storage
CREATE OR REPLACE FUNCTION archive.cleanup_storage()
RETURNS VOID AS $$
DECLARE
    cleanup_count INTEGER := 0;
BEGIN
    -- Remove old temporary export files (older than 30 days)
    -- This would be handled by external file system cleanup
    
    -- Vacuum archive tables
    PERFORM maintenance.smart_vacuum();
    
    -- Update statistics on archive tables
    PERFORM analytics.update_table_statistics();
    
    -- Log cleanup operation
    INSERT INTO monitoring.system_health (metric_name, metric_value)
    VALUES ('archive_cleanup_completed', 1);
END;
$$ LANGUAGE plpgsql;
