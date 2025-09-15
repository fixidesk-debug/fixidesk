#!/bin/bash

# FixiDesk Production Setup Script
# Run this script on a fresh server to set up the production environment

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

# Update system
log "Updating system packages..."
sudo apt-get update && sudo apt-get upgrade -y

# Install Node.js 18
log "Installing Node.js 18..."
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PostgreSQL
log "Installing PostgreSQL..."
sudo apt-get install -y postgresql postgresql-contrib

# Install Redis
log "Installing Redis..."
sudo apt-get install -y redis-server

# Install Nginx
log "Installing Nginx..."
sudo apt-get install -y nginx

# Install additional tools
log "Installing additional tools..."
sudo apt-get install -y git curl wget unzip certbot python3-certbot-nginx fail2ban ufw

# Create application user
log "Creating application user..."
sudo useradd -m -s /bin/bash fixidesk
sudo usermod -aG sudo fixidesk

# Create directories
log "Creating application directories..."
sudo mkdir -p /opt/fixidesk /var/log/fixidesk /var/uploads/fixidesk /var/backups/fixidesk
sudo chown -R fixidesk:fixidesk /opt/fixidesk /var/log/fixidesk /var/uploads/fixidesk /var/backups/fixidesk

# Configure PostgreSQL
log "Configuring PostgreSQL..."
sudo -u postgres createuser fixidesk_user
sudo -u postgres createdb fixidesk_production -O fixidesk_user
sudo -u postgres psql -c "ALTER USER fixidesk_user PASSWORD 'secure_password_change_me';"

# Configure Redis
log "Configuring Redis..."
sudo sed -i 's/# requirepass foobared/requirepass secure_redis_password_change_me/' /etc/redis/redis.conf
sudo systemctl restart redis-server
sudo systemctl enable redis-server

# Configure firewall
log "Configuring firewall..."
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow ssh
sudo ufw allow 'Nginx Full'
sudo ufw --force enable

# Configure fail2ban
log "Configuring fail2ban..."
sudo systemctl enable fail2ban
sudo systemctl start fail2ban

success "Production environment setup completed!"
log "Next steps:"
echo "1. Copy your application code to /opt/fixidesk"
echo "2. Configure .env.production with your settings"
echo "3. Run the deployment script"
echo "4. Configure SSL certificates with certbot"
