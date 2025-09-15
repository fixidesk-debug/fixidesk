#!/bin/bash

# Mailcow SMTP Setup Script for FixiDesk
# This script sets up Mailcow for SMTP email delivery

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
MAILCOW_HOSTNAME=${1:-"mail.fixidesk.help"}
ADMIN_EMAIL=${2:-"admin@fixidesk.help"}
ADMIN_PASSWORD=${3:-"FixiDesk2024!"}

log "Setting up Mailcow SMTP server for FixiDesk"
log "Hostname: $MAILCOW_HOSTNAME"
log "Admin Email: $ADMIN_EMAIL"

# Check prerequisites
check_prerequisites() {
    log "Checking prerequisites..."
    
    if ! command -v docker &> /dev/null; then
        error "Docker is not installed. Please install Docker first."
        exit 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        error "Docker Compose is not installed. Please install Docker Compose first."
        exit 1
    fi
    
    # Check if ports are available
    local ports=(25 465 587 993 995 8080 8443)
    for port in "${ports[@]}"; do
        if netstat -tuln | grep -q ":$port "; then
            warning "Port $port is already in use. This may cause conflicts."
        fi
    done
    
    success "Prerequisites check completed"
}

# Install Docker if not present
install_docker() {
    if ! command -v docker &> /dev/null; then
        log "Installing Docker..."
        curl -fsSL https://get.docker.com -o get-docker.sh
        sudo sh get-docker.sh
        sudo usermod -aG docker $USER
        rm get-docker.sh
        
        log "Installing Docker Compose..."
        sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
        sudo chmod +x /usr/local/bin/docker-compose
        
        success "Docker and Docker Compose installed"
    fi
}

# Create Mailcow configuration
create_mailcow_config() {
    log "Creating Mailcow configuration..."
    
    # Create configuration directory
    mkdir -p mailcow-config/{postfix,dovecot,rspamd,nginx,sogo,clamd,mysql}
    
    # Generate secure passwords
    local mysql_root_password=$(openssl rand -base64 32)
    local mysql_password=$(openssl rand -base64 32)
    local redis_password=$(openssl rand -base64 32)
    
    # Create environment file for Mailcow
    cat > mailcow-config/.env << EOF
# Mailcow Configuration for FixiDesk
MAILCOW_HOSTNAME=$MAILCOW_HOSTNAME
MAILCOW_TZ=Asia/Kolkata

# Database Configuration
MYSQL_ROOT_PASSWORD=$mysql_root_password
MYSQL_PASSWORD=$mysql_password

# Redis Configuration
REDIS_PASSWORD=$redis_password

# Admin Configuration
ADMIN_EMAIL=$ADMIN_EMAIL
ADMIN_PASSWORD=$ADMIN_PASSWORD

# SSL Configuration
SKIP_LETS_ENCRYPT=n
ENABLE_SSL_SNI=y

# Security Settings
ACL_ANYONE=disallow
ALLOW_ADMIN_EMAIL_LOGIN=y

# Network Configuration
IPV4_NETWORK=172.22.1
IPV6_NETWORK=fd4d:6169:6c63:6f77::/64

# Logging
LOG_LINES=9999
EOF

    # Create Postfix main configuration
    cat > mailcow-config/postfix/main.cf << EOF
# Postfix Configuration for FixiDesk SMTP
myhostname = $MAILCOW_HOSTNAME
mydomain = $(echo $MAILCOW_HOSTNAME | cut -d. -f2-)
myorigin = \$mydomain
mydestination = \$myhostname, localhost.\$mydomain, localhost, \$mydomain

# Network settings
inet_interfaces = all
inet_protocols = ipv4

# SMTP Authentication
smtpd_sasl_auth_enable = yes
smtpd_sasl_type = dovecot
smtpd_sasl_path = private/auth
smtpd_sasl_security_options = noanonymous

# TLS Configuration
smtpd_tls_cert_file = /etc/ssl/mail/cert.pem
smtpd_tls_key_file = /etc/ssl/mail/key.pem
smtpd_tls_security_level = may
smtpd_tls_auth_only = yes
smtpd_tls_protocols = !SSLv2, !SSLv3, !TLSv1, !TLSv1.1
smtpd_tls_ciphers = high
smtpd_tls_exclude_ciphers = aNULL, eNULL, EXPORT, DES, RC4, MD5, PSK, SRP, DSS, aECDH, EDH-DSS-DES-CBC3-SHA, EDH-RSA-DES-CBC3-SHA, KRB5-DES, CBC3-SHA

# SMTP Restrictions
smtpd_recipient_restrictions = 
    permit_mynetworks,
    permit_sasl_authenticated,
    reject_unauth_destination,
    reject_rbl_client zen.spamhaus.org,
    reject_rbl_client bl.spamcop.net

# Message size limit (25MB)
message_size_limit = 26214400

# Virtual domains
virtual_mailbox_domains = proxy:mysql:/opt/postfix/conf/sql/mysql_virtual_domains_maps.cf
virtual_mailbox_maps = proxy:mysql:/opt/postfix/conf/sql/mysql_virtual_mailbox_maps.cf
virtual_alias_maps = proxy:mysql:/opt/postfix/conf/sql/mysql_virtual_alias_maps.cf
EOF

    # Create Dovecot configuration
    cat > mailcow-config/dovecot/dovecot.conf << EOF
# Dovecot Configuration for FixiDesk
protocols = imap pop3 lmtp sieve

# SSL Configuration
ssl = required
ssl_cert = </etc/ssl/mail/cert.pem
ssl_key = </etc/ssl/mail/key.pem
ssl_protocols = !SSLv2 !SSLv3 !TLSv1 !TLSv1.1
ssl_cipher_list = ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES128-GCM-SHA256

# Authentication
auth_mechanisms = plain login
passdb {
  driver = sql
  args = /etc/dovecot/dovecot-sql.conf.ext
}
userdb {
  driver = sql
  args = /etc/dovecot/dovecot-sql.conf.ext
}

# Mail location
mail_location = maildir:/var/vmail/%d/%n/Maildir

# IMAP Configuration
service imap-login {
  inet_listener imap {
    port = 0
  }
  inet_listener imaps {
    port = 993
    ssl = yes
  }
}

# POP3 Configuration
service pop3-login {
  inet_listener pop3 {
    port = 0
  }
  inet_listener pop3s {
    port = 995
    ssl = yes
  }
}

# LMTP Configuration
service lmtp {
  unix_listener /var/spool/postfix/private/dovecot-lmtp {
    group = postfix
    mode = 0600
    user = postfix
  }
}

# Authentication service
service auth {
  unix_listener /var/spool/postfix/private/auth {
    group = postfix
    mode = 0660
    user = postfix
  }
}
EOF

    # Create Nginx configuration for web interface
    cat > mailcow-config/nginx/mailcow.conf << EOF
server {
    listen 8080;
    server_name $MAILCOW_HOSTNAME;
    return 301 https://\$server_name:8443\$request_uri;
}

server {
    listen 8443 ssl http2;
    server_name $MAILCOW_HOSTNAME;

    ssl_certificate /etc/ssl/mail/cert.pem;
    ssl_certificate_key /etc/ssl/mail/key.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA384:ECDHE-RSA-AES128-GCM-SHA256;
    ssl_prefer_server_ciphers off;

    location / {
        proxy_pass http://mailcow-sogo:20000;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    location /admin {
        proxy_pass http://mailcow-admin:8080;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
EOF

    success "Mailcow configuration created"
}

# Generate SSL certificates
generate_ssl_certificates() {
    log "Generating SSL certificates..."
    
    mkdir -p mailcow-config/ssl
    
    # Generate self-signed certificate for testing
    openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
        -keyout mailcow-config/ssl/key.pem \
        -out mailcow-config/ssl/cert.pem \
        -subj "/C=IN/ST=State/L=City/O=FixiDesk/CN=$MAILCOW_HOSTNAME"
    
    success "SSL certificates generated"
}

# Start Mailcow services
start_mailcow() {
    log "Starting Mailcow services..."
    
    # Update docker-compose file with generated passwords
    sed -i "s/mailcow_root_password_change_me/$(grep MYSQL_ROOT_PASSWORD mailcow-config/.env | cut -d= -f2)/" docker-compose.mailcow.yml
    sed -i "s/mailcow_password_change_me/$(grep MYSQL_PASSWORD mailcow-config/.env | cut -d= -f2)/" docker-compose.mailcow.yml
    sed -i "s/mailcow_redis_password_change_me/$(grep REDIS_PASSWORD mailcow-config/.env | cut -d= -f2)/" docker-compose.mailcow.yml
    
    # Start services
    docker-compose -f docker-compose.mailcow.yml up -d
    
    # Wait for services to start
    log "Waiting for services to start..."
    sleep 30
    
    # Check if services are running
    if docker-compose -f docker-compose.mailcow.yml ps | grep -q "Up"; then
        success "Mailcow services started successfully"
    else
        error "Failed to start Mailcow services"
        docker-compose -f docker-compose.mailcow.yml logs
        exit 1
    fi
}

# Create FixiDesk email accounts
create_fixidesk_accounts() {
    log "Creating FixiDesk email accounts..."
    
    # Wait for MySQL to be ready
    sleep 10
    
    # Create domain
    docker-compose -f docker-compose.mailcow.yml exec -T mailcow-mysql mysql -u root -p$(grep MYSQL_ROOT_PASSWORD mailcow-config/.env | cut -d= -f2) mailcow << EOF
INSERT INTO domain (domain, description, active) VALUES ('fixidesk.local', 'FixiDesk Domain', 1);
EOF

    # Create admin mailbox
    docker-compose -f docker-compose.mailcow.yml exec -T mailcow-mysql mysql -u root -p$(grep MYSQL_ROOT_PASSWORD mailcow-config/.env | cut -d= -f2) mailcow << EOF
INSERT INTO mailbox (username, password, name, maildir, quota, local_part, domain, active) 
VALUES ('admin@fixidesk.local', '{SSHA256}$(echo -n "$ADMIN_PASSWORD" | openssl dgst -sha256 -binary | base64)', 'FixiDesk Admin', 'fixidesk.local/admin/', 1024, 'admin', 'fixidesk.local', 1);
EOF

    # Create system accounts
    local accounts=("noreply@fixidesk.local" "alerts@fixidesk.local" "support@fixidesk.local")
    for account in "${accounts[@]}"; do
        local local_part=$(echo $account | cut -d@ -f1)
        local password=$(openssl rand -base64 16)
        
        docker-compose -f docker-compose.mailcow.yml exec -T mailcow-mysql mysql -u root -p$(grep MYSQL_ROOT_PASSWORD mailcow-config/.env | cut -d= -f2) mailcow << EOF
INSERT INTO mailbox (username, password, name, maildir, quota, local_part, domain, active) 
VALUES ('$account', '{SSHA256}$(echo -n "$password" | openssl dgst -sha256 -binary | base64)', 'FixiDesk $local_part', 'fixidesk.local/$local_part/', 1024, '$local_part', 'fixidesk.local', 1);
EOF
        
        echo "$account:$password" >> mailcow-config/accounts.txt
    done
    
    success "FixiDesk email accounts created"
}

# Configure FixiDesk SMTP settings
configure_fixidesk_smtp() {
    log "Configuring FixiDesk SMTP settings..."
    
    # Update .env.production with Mailcow SMTP settings
    if [[ -f ".env.production" ]]; then
        sed -i "s/SMTP_HOST=.*/SMTP_HOST=$MAILCOW_HOSTNAME/" .env.production
        sed -i "s/SMTP_PORT=.*/SMTP_PORT=587/" .env.production
        sed -i "s/SMTP_SECURE=.*/SMTP_SECURE=true/" .env.production
        sed -i "s/SMTP_USER=.*/SMTP_USER=noreply@fixidesk.local/" .env.production
        
        # Get noreply password
        local noreply_password=$(grep "noreply@fixidesk.local" mailcow-config/accounts.txt | cut -d: -f2)
        sed -i "s/SMTP_PASS=.*/SMTP_PASS=$noreply_password/" .env.production
        
        success "FixiDesk SMTP configuration updated"
    else
        warning ".env.production not found. Please update SMTP settings manually."
    fi
}

# Display setup summary
display_summary() {
    success "Mailcow SMTP setup completed!"
    
    echo ""
    echo "=== Mailcow SMTP Configuration ==="
    echo "Hostname: $MAILCOW_HOSTNAME"
    echo "Web Interface: https://$MAILCOW_HOSTNAME:8443"
    echo "Admin Email: $ADMIN_EMAIL"
    echo "Admin Password: $ADMIN_PASSWORD"
    echo ""
    echo "=== SMTP Settings for FixiDesk ==="
    echo "SMTP Host: $MAILCOW_HOSTNAME"
    echo "SMTP Port: 587 (STARTTLS)"
    echo "SMTP User: noreply@fixidesk.local"
    echo "SMTP Password: $(grep "noreply@fixidesk.local" mailcow-config/accounts.txt | cut -d: -f2)"
    echo ""
    echo "=== Email Accounts Created ==="
    cat mailcow-config/accounts.txt
    echo ""
    echo "=== Next Steps ==="
    echo "1. Update your DNS records to point to this server"
    echo "2. Configure proper SSL certificates (Let's Encrypt recommended)"
    echo "3. Test email delivery from FixiDesk"
    echo "4. Configure SPF, DKIM, and DMARC records for better deliverability"
    echo ""
    echo "=== Important Files ==="
    echo "Configuration: mailcow-config/"
    echo "Account credentials: mailcow-config/accounts.txt"
    echo "Environment: mailcow-config/.env"
}

# Main execution
main() {
    log "Starting Mailcow SMTP setup for FixiDesk..."
    
    check_prerequisites
    install_docker
    create_mailcow_config
    generate_ssl_certificates
    start_mailcow
    create_fixidesk_accounts
    configure_fixidesk_smtp
    display_summary
}

# Run main function
main "$@"
