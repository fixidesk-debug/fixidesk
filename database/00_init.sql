-- FixiDesk Database Initialization Script
-- This file ensures proper execution order of SQL files

-- Enable required extensions first
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "btree_gin";
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements";

-- Log initialization
DO $$
BEGIN
    RAISE NOTICE 'Starting FixiDesk database initialization...';
END $$;
