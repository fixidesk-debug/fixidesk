# FixiDesk Production Deployment Checklist

## Pre-Deployment Requirements

### 1. Environment Configuration ✅
- [ ] Copy `.env.production.example` to `.env.production`
- [ ] Update all environment variables with production values
- [ ] Verify JWT secrets are at least 64 characters long
- [ ] Configure OAuth provider credentials
- [ ] Set up SMTP credentials for email notifications
- [ ] Configure monitoring and alerting endpoints

### 2. Database Setup ✅
- [ ] Create production PostgreSQL database
- [ ] Run database migrations: `psql -d fixidesk_production -f database/schema.sql`
- [ ] Verify database connection with SSL enabled
- [ ] Set up database backups
- [ ] Configure connection pooling limits

### 3. Redis Setup ✅
- [ ] Install and configure Redis server
- [ ] Set Redis password and security settings
- [ ] Test Redis connection
- [ ] Configure Redis persistence settings

### 4. SSL/TLS Configuration ✅
- [ ] Obtain SSL certificates (Let's Encrypt or commercial)
- [ ] Configure HTTPS in reverse proxy (Nginx/Apache)
- [ ] Update environment variables with SSL paths
- [ ] Test SSL configuration and security headers

### 5. Dependencies Installation ✅
```bash
# Install Node.js dependencies
npm ci --production

# Install system dependencies
sudo apt-get update
sudo apt-get install postgresql-client redis-tools nginx certbot
```

### 6. Security Hardening ✅
- [ ] Configure firewall rules (UFW/iptables)
- [ ] Set up fail2ban for SSH protection
- [ ] Configure proper file permissions
- [ ] Enable audit logging
- [ ] Set up intrusion detection

### 7. Monitoring Setup ✅
- [ ] Configure Prometheus metrics collection
- [ ] Set up Grafana dashboards
- [ ] Configure alert manager
- [ ] Test email and webhook alerts
- [ ] Set up log aggregation

## Deployment Steps

### 1. Server Preparation
```bash
# Create application user
sudo useradd -m -s /bin/bash fixidesk
sudo usermod -aG sudo fixidesk

# Create application directories
sudo mkdir -p /opt/fixidesk
sudo mkdir -p /var/log/fixidesk
sudo mkdir -p /var/uploads/fixidesk
sudo chown -R fixidesk:fixidesk /opt/fixidesk /var/log/fixidesk /var/uploads/fixidesk
```

### 2. Application Deployment
```bash
# Copy application files
sudo cp -r . /opt/fixidesk/
cd /opt/fixidesk

# Install dependencies
npm ci --production

# Set up environment
cp .env.production.example .env.production
# Edit .env.production with actual values

# Set proper permissions
chmod 600 .env.production
chmod +x scripts/*.sh
```

### 3. Database Migration
```bash
# Run database setup
psql -h localhost -U fixidesk_user -d fixidesk_production -f database/schema.sql

# Verify database structure
psql -h localhost -U fixidesk_user -d fixidesk_production -c "\dt"
```

### 4. Service Configuration
```bash
# Create systemd service files
sudo cp deployment/systemd/*.service /etc/systemd/system/
sudo systemctl daemon-reload

# Enable and start services
sudo systemctl enable fixidesk-api
sudo systemctl enable fixidesk-monitoring
sudo systemctl enable fixidesk-ai-orchestrator

sudo systemctl start fixidesk-api
sudo systemctl start fixidesk-monitoring
sudo systemctl start fixidesk-ai-orchestrator
```

### 5. Reverse Proxy Setup (Nginx)
```bash
# Copy Nginx configuration
sudo cp deployment/nginx/fixidesk.conf /etc/nginx/sites-available/
sudo ln -s /etc/nginx/sites-available/fixidesk.conf /etc/nginx/sites-enabled/

# Test and reload Nginx
sudo nginx -t
sudo systemctl reload nginx
```

## Post-Deployment Verification

### 1. Health Checks ✅
- [ ] API health endpoint: `curl https://your-domain.com/health`
- [ ] Database connectivity test
- [ ] Redis connectivity test
- [ ] Monitoring endpoints accessible
- [ ] WebSocket connections working

### 2. Security Verification ✅
- [ ] SSL certificate valid and properly configured
- [ ] Security headers present (run SSL Labs test)
- [ ] Rate limiting working
- [ ] Authentication flows working
- [ ] 2FA setup and verification working

### 3. Functionality Testing ✅
- [ ] User registration and login
- [ ] OAuth providers working
- [ ] Ticket creation and management
- [ ] Chat functionality
- [ ] Email notifications
- [ ] File uploads
- [ ] AI features working

### 4. Performance Testing ✅
- [ ] Load testing with expected traffic
- [ ] Database query performance
- [ ] Memory usage monitoring
- [ ] Response time verification
- [ ] Concurrent user testing

### 5. Monitoring Validation ✅
- [ ] Metrics collection working
- [ ] Alerts triggering correctly
- [ ] Log aggregation functioning
- [ ] Dashboard displaying data
- [ ] Backup processes running

## Production Maintenance

### Daily Tasks
- [ ] Check system health dashboard
- [ ] Review error logs
- [ ] Monitor resource usage
- [ ] Verify backup completion

### Weekly Tasks
- [ ] Security updates
- [ ] Performance review
- [ ] Capacity planning
- [ ] Backup restoration test

### Monthly Tasks
- [ ] Full security audit
- [ ] Disaster recovery test
- [ ] Performance optimization
- [ ] Documentation updates

## Rollback Plan

### Emergency Rollback Steps
1. **Stop current services**
   ```bash
   sudo systemctl stop fixidesk-*
   ```

2. **Restore previous version**
   ```bash
   cd /opt/fixidesk
   git checkout previous-stable-tag
   npm ci --production
   ```

3. **Restore database backup**
   ```bash
   pg_restore -h localhost -U fixidesk_user -d fixidesk_production backup.sql
   ```

4. **Restart services**
   ```bash
   sudo systemctl start fixidesk-*
   ```

### Rollback Triggers
- Critical security vulnerability
- Database corruption
- Service unavailability > 5 minutes
- Data loss detected
- Performance degradation > 50%

## Contact Information

### Emergency Contacts
- **DevOps Team**: devops@your-company.com
- **Security Team**: security@your-company.com
- **On-call Engineer**: +1-xxx-xxx-xxxx

### External Services
- **DNS Provider**: Cloudflare/Route53
- **SSL Provider**: Let's Encrypt/DigiCert
- **Monitoring**: DataDog/New Relic
- **Backup Storage**: AWS S3/Google Cloud

## Deployment Completion Checklist

- [ ] All services running and healthy
- [ ] Monitoring and alerting configured
- [ ] SSL certificates installed and valid
- [ ] Database migrations completed
- [ ] Security hardening applied
- [ ] Performance benchmarks met
- [ ] Documentation updated
- [ ] Team notified of deployment
- [ ] Rollback plan tested and ready
