#!/bin/bash

# FixiDesk Backup and Restore Script
# Usage: ./scripts/backup-restore.sh [backup|restore] [backup_file]

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log() { echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"; }
error() { echo -e "${RED}[ERROR]${NC} $1" >&2; }
success() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }
warning() { echo -e "${YELLOW}[WARNING]${NC} $1"; }

# Configuration
BACKUP_DIR="/var/backups/fixidesk"
APP_DIR="/opt/fixidesk"
RETENTION_DAYS=30
S3_BUCKET=${S3_BACKUP_BUCKET:-""}
AWS_REGION=${AWS_REGION:-"us-east-1"}

# Load environment variables
if [[ -f "$APP_DIR/.env.production" ]]; then
    source "$APP_DIR/.env.production"
fi

# Create backup
create_backup() {
    local timestamp=$(date +%Y%m%d_%H%M%S)
    local backup_name="fixidesk_backup_$timestamp"
    local backup_path="$BACKUP_DIR/$backup_name"
    
    log "Creating backup: $backup_name"
    
    # Create backup directory
    sudo mkdir -p "$backup_path"
    
    # Backup database
    log "Backing up PostgreSQL database..."
    pg_dump "$DATABASE_URL" | gzip > "$backup_path/database.sql.gz"
    
    # Backup Redis data
    log "Backing up Redis data..."
    redis-cli --rdb "$backup_path/redis.rdb" > /dev/null 2>&1 || warning "Redis backup failed"
    
    # Backup application files
    log "Backing up application files..."
    sudo tar -czf "$backup_path/application.tar.gz" -C "$APP_DIR" \
        --exclude=node_modules \
        --exclude=logs \
        --exclude=.git \
        .
    
    # Backup configuration files
    log "Backing up configuration files..."
    sudo cp "$APP_DIR/.env.production" "$backup_path/env.production"
    
    # Backup uploaded files
    if [[ -d "/var/uploads/fixidesk" ]]; then
        log "Backing up uploaded files..."
        sudo tar -czf "$backup_path/uploads.tar.gz" -C "/var/uploads" fixidesk
    fi
    
    # Backup SSL certificates
    if [[ -d "/etc/ssl/fixidesk" ]]; then
        log "Backing up SSL certificates..."
        sudo tar -czf "$backup_path/ssl.tar.gz" -C "/etc/ssl" fixidesk
    fi
    
    # Create backup manifest
    cat > "$backup_path/manifest.json" << EOF
{
    "backup_name": "$backup_name",
    "timestamp": "$timestamp",
    "version": "$(git -C $APP_DIR rev-parse HEAD 2>/dev/null || echo 'unknown')",
    "database_size": "$(stat -c%s "$backup_path/database.sql.gz" 2>/dev/null || echo 0)",
    "application_size": "$(stat -c%s "$backup_path/application.tar.gz" 2>/dev/null || echo 0)",
    "uploads_size": "$(stat -c%s "$backup_path/uploads.tar.gz" 2>/dev/null || echo 0)",
    "total_size": "$(du -sb "$backup_path" | cut -f1)"
}
EOF
    
    # Create archive
    log "Creating backup archive..."
    sudo tar -czf "$BACKUP_DIR/$backup_name.tar.gz" -C "$BACKUP_DIR" "$backup_name"
    sudo rm -rf "$backup_path"
    
    # Upload to S3 if configured
    if [[ -n "$S3_BUCKET" ]]; then
        upload_to_s3 "$BACKUP_DIR/$backup_name.tar.gz" "$backup_name.tar.gz"
    fi
    
    # Set permissions
    sudo chown $(whoami):$(whoami) "$BACKUP_DIR/$backup_name.tar.gz"
    
    success "Backup created: $BACKUP_DIR/$backup_name.tar.gz"
    echo "$BACKUP_DIR/$backup_name.tar.gz"
}

# Upload backup to S3
upload_to_s3() {
    local local_file="$1"
    local s3_key="$2"
    
    log "Uploading backup to S3: s3://$S3_BUCKET/$s3_key"
    
    if command -v aws &> /dev/null; then
        aws s3 cp "$local_file" "s3://$S3_BUCKET/$s3_key" --region "$AWS_REGION"
        success "Backup uploaded to S3"
    else
        warning "AWS CLI not found, skipping S3 upload"
    fi
}

# Download backup from S3
download_from_s3() {
    local s3_key="$1"
    local local_file="$2"
    
    log "Downloading backup from S3: s3://$S3_BUCKET/$s3_key"
    
    if command -v aws &> /dev/null; then
        aws s3 cp "s3://$S3_BUCKET/$s3_key" "$local_file" --region "$AWS_REGION"
        success "Backup downloaded from S3"
    else
        error "AWS CLI not found, cannot download from S3"
        exit 1
    fi
}

# Restore from backup
restore_backup() {
    local backup_file="$1"
    
    if [[ ! -f "$backup_file" ]]; then
        error "Backup file not found: $backup_file"
        exit 1
    fi
    
    log "Restoring from backup: $backup_file"
    
    # Create temporary restore directory
    local restore_dir="/tmp/fixidesk_restore_$(date +%s)"
    mkdir -p "$restore_dir"
    
    # Extract backup
    log "Extracting backup archive..."
    tar -xzf "$backup_file" -C "$restore_dir"
    
    local backup_name=$(basename "$backup_file" .tar.gz)
    local backup_path="$restore_dir/$backup_name"
    
    # Verify backup integrity
    if [[ ! -f "$backup_path/manifest.json" ]]; then
        error "Invalid backup: manifest.json not found"
        exit 1
    fi
    
    # Stop services
    log "Stopping FixiDesk services..."
    sudo systemctl stop fixidesk-api fixidesk-monitoring fixidesk-ai-orchestrator || true
    
    # Restore database
    if [[ -f "$backup_path/database.sql.gz" ]]; then
        log "Restoring PostgreSQL database..."
        
        # Create backup of current database
        pg_dump "$DATABASE_URL" | gzip > "/tmp/current_db_backup_$(date +%s).sql.gz"
        
        # Drop and recreate database
        local db_name=$(echo "$DATABASE_URL" | sed 's/.*\///')
        psql -c "DROP DATABASE IF EXISTS ${db_name}_temp;" template1
        psql -c "CREATE DATABASE ${db_name}_temp;" template1
        
        # Restore from backup
        gunzip -c "$backup_path/database.sql.gz" | psql "${DATABASE_URL}_temp"
        
        # Switch databases
        psql -c "DROP DATABASE IF EXISTS $db_name;" template1
        psql -c "ALTER DATABASE ${db_name}_temp RENAME TO $db_name;" template1
        
        success "Database restored"
    fi
    
    # Restore Redis data
    if [[ -f "$backup_path/redis.rdb" ]]; then
        log "Restoring Redis data..."
        sudo systemctl stop redis-server
        sudo cp "$backup_path/redis.rdb" /var/lib/redis/dump.rdb
        sudo chown redis:redis /var/lib/redis/dump.rdb
        sudo systemctl start redis-server
        success "Redis data restored"
    fi
    
    # Restore application files
    if [[ -f "$backup_path/application.tar.gz" ]]; then
        log "Restoring application files..."
        
        # Backup current application
        sudo mv "$APP_DIR" "${APP_DIR}_backup_$(date +%s)"
        sudo mkdir -p "$APP_DIR"
        
        # Extract application files
        sudo tar -xzf "$backup_path/application.tar.gz" -C "$APP_DIR"
        sudo chown -R fixidesk:fixidesk "$APP_DIR"
        
        success "Application files restored"
    fi
    
    # Restore environment configuration
    if [[ -f "$backup_path/env.production" ]]; then
        log "Restoring environment configuration..."
        sudo cp "$backup_path/env.production" "$APP_DIR/.env.production"
        sudo chown fixidesk:fixidesk "$APP_DIR/.env.production"
        sudo chmod 600 "$APP_DIR/.env.production"
        success "Environment configuration restored"
    fi
    
    # Restore uploaded files
    if [[ -f "$backup_path/uploads.tar.gz" ]]; then
        log "Restoring uploaded files..."
        sudo mkdir -p "/var/uploads"
        sudo tar -xzf "$backup_path/uploads.tar.gz" -C "/var/uploads"
        sudo chown -R fixidesk:fixidesk "/var/uploads/fixidesk"
        success "Uploaded files restored"
    fi
    
    # Restore SSL certificates
    if [[ -f "$backup_path/ssl.tar.gz" ]]; then
        log "Restoring SSL certificates..."
        sudo mkdir -p "/etc/ssl"
        sudo tar -xzf "$backup_path/ssl.tar.gz" -C "/etc/ssl"
        success "SSL certificates restored"
    fi
    
    # Install dependencies
    log "Installing dependencies..."
    cd "$APP_DIR"
    npm ci --production
    
    # Start services
    log "Starting FixiDesk services..."
    sudo systemctl start fixidesk-api fixidesk-monitoring fixidesk-ai-orchestrator
    
    # Cleanup
    rm -rf "$restore_dir"
    
    success "Restore completed successfully"
}

# List available backups
list_backups() {
    log "Available local backups:"
    
    if [[ -d "$BACKUP_DIR" ]]; then
        ls -la "$BACKUP_DIR"/*.tar.gz 2>/dev/null | while read -r line; do
            echo "  $line"
        done
    else
        echo "  No local backups found"
    fi
    
    if [[ -n "$S3_BUCKET" ]] && command -v aws &> /dev/null; then
        log "Available S3 backups:"
        aws s3 ls "s3://$S3_BUCKET/" --region "$AWS_REGION" | grep "fixidesk_backup_" | while read -r line; do
            echo "  $line"
        done
    fi
}

# Cleanup old backups
cleanup_backups() {
    log "Cleaning up backups older than $RETENTION_DAYS days..."
    
    # Local cleanup
    if [[ -d "$BACKUP_DIR" ]]; then
        find "$BACKUP_DIR" -name "fixidesk_backup_*.tar.gz" -mtime +$RETENTION_DAYS -delete
        success "Local backup cleanup completed"
    fi
    
    # S3 cleanup
    if [[ -n "$S3_BUCKET" ]] && command -v aws &> /dev/null; then
        local cutoff_date=$(date -d "$RETENTION_DAYS days ago" +%Y-%m-%d)
        aws s3 ls "s3://$S3_BUCKET/" --region "$AWS_REGION" | \
        awk '$1 < "'$cutoff_date'" {print $4}' | \
        grep "fixidesk_backup_" | \
        while read -r file; do
            aws s3 rm "s3://$S3_BUCKET/$file" --region "$AWS_REGION"
            log "Deleted S3 backup: $file"
        done
        success "S3 backup cleanup completed"
    fi
}

# Verify backup integrity
verify_backup() {
    local backup_file="$1"
    
    if [[ ! -f "$backup_file" ]]; then
        error "Backup file not found: $backup_file"
        return 1
    fi
    
    log "Verifying backup integrity: $backup_file"
    
    # Check if archive is valid
    if ! tar -tzf "$backup_file" > /dev/null 2>&1; then
        error "Backup archive is corrupted"
        return 1
    fi
    
    # Extract and check manifest
    local temp_dir="/tmp/backup_verify_$(date +%s)"
    mkdir -p "$temp_dir"
    
    tar -xzf "$backup_file" -C "$temp_dir"
    local backup_name=$(basename "$backup_file" .tar.gz)
    
    if [[ ! -f "$temp_dir/$backup_name/manifest.json" ]]; then
        error "Backup manifest not found"
        rm -rf "$temp_dir"
        return 1
    fi
    
    # Verify database backup
    if [[ -f "$temp_dir/$backup_name/database.sql.gz" ]]; then
        if ! gunzip -t "$temp_dir/$backup_name/database.sql.gz" 2>/dev/null; then
            error "Database backup is corrupted"
            rm -rf "$temp_dir"
            return 1
        fi
    fi
    
    rm -rf "$temp_dir"
    success "Backup verification passed"
    return 0
}

# Schedule automated backups
schedule_backups() {
    local schedule="${1:-0 2 * * *}"  # Default: daily at 2 AM
    
    log "Scheduling automated backups with cron: $schedule"
    
    # Create backup script
    cat > /tmp/fixidesk-backup-cron.sh << EOF
#!/bin/bash
cd "$APP_DIR"
./scripts/backup-restore.sh backup
./scripts/backup-restore.sh cleanup
EOF
    
    chmod +x /tmp/fixidesk-backup-cron.sh
    sudo mv /tmp/fixidesk-backup-cron.sh /usr/local/bin/
    
    # Add to crontab
    (crontab -l 2>/dev/null; echo "$schedule /usr/local/bin/fixidesk-backup-cron.sh >> /var/log/fixidesk-backup.log 2>&1") | crontab -
    
    success "Automated backups scheduled: $schedule"
}

# Main function
main() {
    local action="$1"
    local backup_file="$2"
    
    case "$action" in
        "backup")
            create_backup
            ;;
        "restore")
            if [[ -z "$backup_file" ]]; then
                error "Backup file required for restore"
                echo "Usage: $0 restore <backup_file>"
                exit 1
            fi
            
            # Download from S3 if it's an S3 path
            if [[ "$backup_file" =~ ^s3:// ]]; then
                local s3_key=$(echo "$backup_file" | sed 's|s3://[^/]*/||')
                local local_file="/tmp/$(basename "$s3_key")"
                download_from_s3 "$s3_key" "$local_file"
                backup_file="$local_file"
            fi
            
            verify_backup "$backup_file"
            restore_backup "$backup_file"
            ;;
        "list")
            list_backups
            ;;
        "cleanup")
            cleanup_backups
            ;;
        "verify")
            if [[ -z "$backup_file" ]]; then
                error "Backup file required for verification"
                exit 1
            fi
            verify_backup "$backup_file"
            ;;
        "schedule")
            schedule_backups "$backup_file"
            ;;
        *)
            echo "Usage: $0 {backup|restore|list|cleanup|verify|schedule} [backup_file|schedule]"
            echo ""
            echo "Commands:"
            echo "  backup                    Create a new backup"
            echo "  restore <backup_file>     Restore from backup file"
            echo "  list                      List available backups"
            echo "  cleanup                   Remove old backups"
            echo "  verify <backup_file>      Verify backup integrity"
            echo "  schedule [cron_schedule]  Schedule automated backups"
            echo ""
            echo "Examples:"
            echo "  $0 backup"
            echo "  $0 restore /var/backups/fixidesk/fixidesk_backup_20241212_020000.tar.gz"
            echo "  $0 restore s3://my-bucket/fixidesk_backup_20241212_020000.tar.gz"
            echo "  $0 schedule '0 2 * * *'"
            exit 1
            ;;
    esac
}

# Run main function
main "$@"
