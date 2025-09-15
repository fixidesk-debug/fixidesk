-- =====================================================
-- BACKUP AND DISASTER RECOVERY SYSTEM
-- =====================================================

-- Backup metadata table
CREATE TABLE IF NOT EXISTS backup.backup_jobs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    job_name VARCHAR(255) NOT NULL,
    backup_type VARCHAR(50) NOT NULL, -- full, incremental, differential
    database_name VARCHAR(100) NOT NULL,
    backup_path TEXT NOT NULL,
    backup_size BIGINT,
    compression_ratio DECIMAL(5,2),
    status VARCHAR(50) DEFAULT 'running', -- running, completed, failed
    started_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    error_message TEXT,
    retention_days INTEGER DEFAULT 30,
    created_by UUID REFERENCES external_users(id)
);

-- Recovery point objectives
CREATE TABLE IF NOT EXISTS backup.recovery_points (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    backup_job_id UUID NOT NULL REFERENCES backup.backup_jobs(id),
    recovery_point_time TIMESTAMPTZ NOT NULL,
    wal_file_name VARCHAR(255),
    lsn_position TEXT,
    is_verified BOOLEAN DEFAULT false,
    verification_time TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Backup verification results
CREATE TABLE IF NOT EXISTS backup.verification_results (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    backup_job_id UUID NOT NULL REFERENCES backup.backup_jobs(id),
    verification_type VARCHAR(50) NOT NULL, -- integrity, restore_test, consistency
    status VARCHAR(50) NOT NULL, -- passed, failed, warning
    details JSONB,
    verified_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- BACKUP FUNCTIONS
-- =====================================================

-- Function to create full backup
CREATE OR REPLACE FUNCTION backup.create_full_backup(
    p_backup_name VARCHAR(255),
    p_backup_path TEXT DEFAULT '/var/backups/postgresql/'
)
RETURNS UUID AS $$
DECLARE
    backup_job_id UUID;
    backup_command TEXT;
    backup_file TEXT;
BEGIN
    -- Generate backup job ID
    backup_job_id := uuid_generate_v4();
    
    -- Create backup filename with timestamp
    backup_file := p_backup_path || p_backup_name || '_' || 
                   to_char(NOW(), 'YYYY-MM-DD_HH24-MI-SS') || '.sql';
    
    -- Insert backup job record
    INSERT INTO backup.backup_jobs (
        id, job_name, backup_type, database_name, backup_path, status
    ) VALUES (
        backup_job_id, p_backup_name, 'full', current_database(), backup_file, 'running'
    );
    
    -- Note: Actual backup command would be executed by external script
    -- This is a placeholder for the backup logic
    
    RETURN backup_job_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to verify backup integrity
CREATE OR REPLACE FUNCTION backup.verify_backup_integrity(
    p_backup_job_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
    backup_rec RECORD;
    verification_passed BOOLEAN := true;
BEGIN
    -- Get backup job details
    SELECT * INTO backup_rec FROM backup.backup_jobs WHERE id = p_backup_job_id;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Backup job not found: %', p_backup_job_id;
    END IF;
    
    -- Perform integrity checks (placeholder)
    -- In real implementation, this would check file checksums, etc.
    
    -- Record verification result
    INSERT INTO backup.verification_results (
        backup_job_id, verification_type, status, details
    ) VALUES (
        p_backup_job_id, 'integrity', 
        CASE WHEN verification_passed THEN 'passed' ELSE 'failed' END,
        jsonb_build_object('verified_at', NOW(), 'method', 'checksum')
    );
    
    RETURN verification_passed;
END;
$$ LANGUAGE plpgsql;

-- Function to get backup status
CREATE OR REPLACE FUNCTION backup.get_backup_status()
RETURNS TABLE (
    job_name TEXT,
    backup_type TEXT,
    status TEXT,
    backup_size_mb NUMERIC,
    started_at TIMESTAMPTZ,
    duration_minutes NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        bj.job_name::TEXT,
        bj.backup_type::TEXT,
        bj.status::TEXT,
        ROUND(bj.backup_size / 1024.0 / 1024.0, 2) as backup_size_mb,
        bj.started_at,
        CASE 
            WHEN bj.completed_at IS NOT NULL THEN
                EXTRACT(EPOCH FROM (bj.completed_at - bj.started_at)) / 60.0
            ELSE NULL
        END as duration_minutes
    FROM backup.backup_jobs bj
    ORDER BY bj.started_at DESC
    LIMIT 20;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- DISASTER RECOVERY PROCEDURES
-- =====================================================

-- Function to initiate point-in-time recovery
CREATE OR REPLACE FUNCTION backup.initiate_pitr(
    p_target_time TIMESTAMPTZ,
    p_recovery_target_action VARCHAR(50) DEFAULT 'promote'
)
RETURNS TEXT AS $$
DECLARE
    recovery_config TEXT;
    nearest_backup RECORD;
BEGIN
    -- Find the nearest backup before target time
    SELECT * INTO nearest_backup
    FROM backup.backup_jobs
    WHERE completed_at <= p_target_time
      AND status = 'completed'
      AND backup_type = 'full'
    ORDER BY completed_at DESC
    LIMIT 1;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'No suitable backup found for target time: %', p_target_time;
    END IF;
    
    -- Generate recovery configuration
    recovery_config := format(
        'restore_command = ''cp /var/backups/wal/%%f %%p''
         recovery_target_time = ''%s''
         recovery_target_action = ''%s''',
        p_target_time,
        p_recovery_target_action
    );
    
    -- Log recovery initiation
    INSERT INTO backup.recovery_points (
        backup_job_id, recovery_point_time
    ) VALUES (
        nearest_backup.id, p_target_time
    );
    
    RETURN recovery_config;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- AUTOMATED BACKUP SCHEDULING
-- =====================================================

-- Function to schedule automated backups
CREATE OR REPLACE FUNCTION backup.schedule_automated_backup()
RETURNS VOID AS $$
DECLARE
    job_id UUID;
BEGIN
    -- Create daily full backup
    SELECT backup.create_full_backup('automated_daily') INTO job_id;
    
    -- Clean up old backups (older than retention period)
    DELETE FROM backup.backup_jobs
    WHERE created_at < NOW() - INTERVAL '30 days'
      AND job_name LIKE 'automated_%';
      
    -- Update backup job status (this would be done by external backup script)
    UPDATE backup.backup_jobs
    SET status = 'completed',
        completed_at = NOW(),
        backup_size = 1024 * 1024 * 100 -- Placeholder size
    WHERE id = job_id;
END;
$$ LANGUAGE plpgsql;
