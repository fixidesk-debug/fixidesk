#!/bin/bash

# FixiDesk Production Deployment Script
# Usage: ./scripts/deploy.sh [environment]

set -e  # Exit on any error

# Configuration
ENVIRONMENT=${1:-production}
APP_NAME="fixidesk"
APP_USER="fixidesk"
APP_DIR="/opt/fixidesk"
LOG_DIR="/var/log/fixidesk"
BACKUP_DIR="/var/backups/fixidesk"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging function
log() {
    echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1" >&2
}

success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

# Check if running as root
check_root() {
    if [[ $EUID -eq 0 ]]; then
        error "This script should not be run as root"
        exit 1
    fi
}

# Check prerequisites
check_prerequisites() {
    log "Checking prerequisites..."
    
    # Check if required commands exist
    local commands=("node" "npm" "psql" "redis-cli" "nginx" "systemctl")
    for cmd in "${commands[@]}"; do
        if ! command -v $cmd &> /dev/null; then
            error "$cmd is not installed"
            exit 1
        fi
    done
    
    # Check Node.js version
    local node_version=$(node --version | cut -d'v' -f2)
    local required_version="18.0.0"
    if ! printf '%s\n%s\n' "$required_version" "$node_version" | sort -V -C; then
        error "Node.js version $node_version is too old. Required: $required_version+"
        exit 1
    fi
    
    success "Prerequisites check passed"
}

# Create backup
create_backup() {
    log "Creating backup..."
    
    local timestamp=$(date +%Y%m%d_%H%M%S)
    local backup_file="$BACKUP_DIR/backup_$timestamp"
    
    # Create backup directory
    sudo mkdir -p $BACKUP_DIR
    
    # Backup database
    log "Backing up database..."
    pg_dump $DATABASE_URL > "$backup_file.sql"
    
    # Backup application files
    log "Backing up application files..."
    sudo tar -czf "$backup_file.tar.gz" -C $APP_DIR .
    
    # Backup environment file
    sudo cp $APP_DIR/.env.production "$backup_file.env"
    
    success "Backup created: $backup_file"
    echo $backup_file > /tmp/fixidesk_backup_path
}

# Stop services
stop_services() {
    log "Stopping services..."
    
    local services=("fixidesk-api" "fixidesk-monitoring" "fixidesk-ai-orchestrator")
    for service in "${services[@]}"; do
        if systemctl is-active --quiet $service; then
            log "Stopping $service..."
            sudo systemctl stop $service
        fi
    done
    
    success "Services stopped"
}

# Start services
start_services() {
    log "Starting services..."
    
    local services=("fixidesk-api" "fixidesk-monitoring" "fixidesk-ai-orchestrator")
    for service in "${services[@]}"; do
        log "Starting $service..."
        sudo systemctl start $service
        
        # Wait for service to start
        sleep 5
        
        if systemctl is-active --quiet $service; then
            success "$service started successfully"
        else
            error "$service failed to start"
            sudo journalctl -u $service --no-pager -n 20
            exit 1
        fi
    done
}

# Deploy application
deploy_application() {
    log "Deploying application..."
    
    # Install dependencies
    log "Installing dependencies..."
    cd $APP_DIR
    npm ci --production --silent
    
    # Run database migrations if needed
    if [[ -f "database/migrations.sql" ]]; then
        log "Running database migrations..."
        psql $DATABASE_URL -f database/migrations.sql
    fi
    
    # Set proper permissions
    log "Setting permissions..."
    sudo chown -R $APP_USER:$APP_USER $APP_DIR
    sudo chmod 600 $APP_DIR/.env.production
    sudo chmod +x $APP_DIR/scripts/*.sh
    
    success "Application deployed"
}

# Health check
health_check() {
    log "Performing health checks..."
    
    local max_attempts=30
    local attempt=1
    
    while [[ $attempt -le $max_attempts ]]; do
        log "Health check attempt $attempt/$max_attempts..."
        
        # Check API health
        if curl -f -s http://localhost:3000/health > /dev/null; then
            success "API health check passed"
            break
        fi
        
        if [[ $attempt -eq $max_attempts ]]; then
            error "Health check failed after $max_attempts attempts"
            return 1
        fi
        
        sleep 10
        ((attempt++))
    done
    
    # Additional checks
    log "Checking database connection..."
    if psql $DATABASE_URL -c "SELECT 1;" > /dev/null 2>&1; then
        success "Database connection OK"
    else
        error "Database connection failed"
        return 1
    fi
    
    log "Checking Redis connection..."
    if redis-cli ping > /dev/null 2>&1; then
        success "Redis connection OK"
    else
        error "Redis connection failed"
        return 1
    fi
    
    success "All health checks passed"
}

# Rollback function
rollback() {
    error "Deployment failed. Starting rollback..."
    
    # Stop current services
    stop_services
    
    # Get backup path
    local backup_path=$(cat /tmp/fixidesk_backup_path 2>/dev/null || echo "")
    
    if [[ -n "$backup_path" && -f "$backup_path.tar.gz" ]]; then
        log "Restoring from backup: $backup_path"
        
        # Restore application files
        sudo tar -xzf "$backup_path.tar.gz" -C $APP_DIR
        
        # Restore database
        psql $DATABASE_URL < "$backup_path.sql"
        
        # Restore environment
        sudo cp "$backup_path.env" $APP_DIR/.env.production
        
        # Start services
        start_services
        
        success "Rollback completed"
    else
        error "No backup found for rollback"
        exit 1
    fi
}

# Main deployment function
main() {
    log "Starting FixiDesk deployment to $ENVIRONMENT environment"
    
    # Load environment variables
    if [[ -f "$APP_DIR/.env.$ENVIRONMENT" ]]; then
        source "$APP_DIR/.env.$ENVIRONMENT"
    else
        error "Environment file .env.$ENVIRONMENT not found"
        exit 1
    fi
    
    # Trap errors for rollback
    trap rollback ERR
    
    check_root
    check_prerequisites
    create_backup
    stop_services
    deploy_application
    start_services
    
    # Remove error trap before health check
    trap - ERR
    
    if health_check; then
        success "Deployment completed successfully!"
        
        # Clean up old backups (keep last 5)
        log "Cleaning up old backups..."
        sudo find $BACKUP_DIR -name "backup_*" -type f | sort -r | tail -n +6 | sudo xargs rm -f
        
        # Send deployment notification
        if [[ -n "$SLACK_WEBHOOK_URL" ]]; then
            curl -X POST -H 'Content-type: application/json' \
                --data "{\"text\":\"✅ FixiDesk deployment to $ENVIRONMENT completed successfully\"}" \
                "$SLACK_WEBHOOK_URL" > /dev/null 2>&1 || true
        fi
        
        log "Deployment summary:"
        echo "  Environment: $ENVIRONMENT"
        echo "  Timestamp: $(date)"
        echo "  Services: fixidesk-api, fixidesk-monitoring, fixidesk-ai-orchestrator"
        echo "  Health Status: ✅ All systems operational"
        
    else
        error "Health check failed. Starting rollback..."
        rollback
        exit 1
    fi
}

# Script entry point
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi
