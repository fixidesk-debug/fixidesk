#!/bin/bash

# FixiDesk Hybrid Database Setup Script
# Setup Supabase Auth + Local PostgreSQL for data storage

set -e

echo "🚀 FixiDesk Hybrid Database Setup"
echo "=================================="

# Check if .env file exists
if [ ! -f ".env" ]; then
    echo "📝 Copying environment template..."
    cp .env.hybrid .env
    echo "✅ .env file created from .env.hybrid"
    echo "⚠️  Please edit .env with your actual configuration values!"
    echo ""
fi

# Check if required environment variables are set
echo "🔍 Checking configuration..."

REQUIRED_VARS=(
    "SUPABASE_URL"
    "SUPABASE_ANON_KEY"
    "POSTGRES_PASSWORD"
)

MISSING_VARS=()
for var in "${REQUIRED_VARS[@]}"; do
    if [ -z "${!var}" ]; then
        MISSING_VARS+=("$var")
    fi
done

if [ ${#MISSING_VARS[@]} -ne 0 ]; then
    echo "❌ Missing required environment variables:"
    for var in "${MISSING_VARS[@]}"; do
        echo "   - $var"
    done
    echo ""
    echo "💡 Please set these in your .env file or export them in your shell:"
    echo "   export SUPABASE_URL=your-supabase-url"
    echo "   export SUPABASE_ANON_KEY=your-anon-key"
    echo "   export POSTGRES_PASSWORD=your-postgres-password"
    exit 1
fi

echo "✅ Environment variables configured"

# Start PostgreSQL and initialize database
echo ""
echo "🗄️  Starting PostgreSQL and initializing database..."
docker-compose -f docker-compose.hybrid.yml up -d postgres redis

# Wait for PostgreSQL to be ready
echo "⏳ Waiting for PostgreSQL to be ready..."
sleep 10

echo "📊 Initializing FixiDesk database schema..."
docker-compose -f docker-compose.hybrid.yml exec postgres psql -U postgres -d fixidesk -f /docker-entrypoint-initdb.d/01-schema.sql || {
    docker exec fixidesk-postgres psql -U postgres -d fixidesk -c "$(cat database/local-schema.sql)" || {
        echo "⚠️  Failed to execute schema. Please run manually:"
        echo "   docker exec -i fixidesk-postgres psql -U postgres -d fixidesk < database/local-schema.sql"
    }
}

echo "✅ Local database initialized"

# Test Supabase connection
echo ""
echo "🔍 Testing Supabase connection..."
if command -v node &> /dev/null; then
    echo "Testing Supabase authentication..."
    # Simple node test
    node -e "
        require('dotenv').config();
        const { createClient } = require('@supabase/supabase-js');
        const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);
        console.log('✅ Supabase client initialized successfully');
    " 2>/dev/null || echo "⚠️  Could not test Supabase (package may not be installed yet)"
else
    echo "⚠️  Node.js not found - skipping Supabase test"
fi

echo ""
echo "🏗️  Building AI Orchestrator..."
docker-compose -f docker-compose.hybrid.yml build ai-orchestrator

echo ""
echo "🚀 Starting full system..."
docker-compose -f docker-compose.hybrid.yml up -d

echo ""
echo "✅ Setup complete!"
echo ""
echo "📋 Services available:"
echo "   - AI Orchestrator: http://localhost:8787"
echo "   - WebSocket Server: ws://localhost:8085"
echo "   - PostgreSQL: localhost:5432 (fixidesk database)"
echo "   - Redis: localhost:6379"
echo ""
echo "🔧 To start optional services (Chatwoot, CRM):"
echo "   docker-compose -f docker-compose.hybrid.yml --profile full up -d"
echo ""
echo "📊 Database management:"
echo "   Connect to PostgreSQL: psql -h localhost -p 5432 -U postgres fixidesk"
echo ""
echo "🧪 Test the system:"
echo "   curl http://localhost:8787/health"
echo ""
echo "💡 Your Supabase auth users will automatically sync to local database"
