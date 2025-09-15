# Mailcow SMTP Server Setup for FixiDesk

This guide provides comprehensive instructions for setting up Mailcow as the SMTP server for FixiDesk platform.

## Overview

Mailcow is a complete email server solution that provides:
- SMTP server (Postfix) for sending emails
- IMAP/POP3 server (Dovecot) for email access
- Web interface for administration
- Anti-spam and security features
- Docker-based deployment

## Prerequisites

- Docker and Docker Compose installed
- At least 4GB RAM and 20GB disk space
- Domain name configured (mail.fixidesk.help)
- Ports 25, 465, 587, 993, 995, 8080, 8443 available

## Quick Setup

### Windows
```batch
cd native-setup
setup-mailcow.bat
```

### Linux/macOS
```bash
cd scripts
chmod +x setup-mailcow.sh
./setup-mailcow.sh mail.fixidesk.help admin@fixidesk.help
```

## Manual Setup

### 1. Environment Configuration

The Mailcow configuration is defined in `mailcow.env`:

```env
# Mailcow Configuration
MAILCOW_HOSTNAME=mail.fixidesk.help
ADDITIONAL_SAN=

# MySQL Configuration
MAILCOW_MYSQL_ROOT_PASSWORD=mailcowpass123
MAILCOW_MYSQL_PASSWORD=mailcowpass123

# Network Configuration
IPV4_NETWORK=172.22.1
IPV6_NETWORK=fd4d:6169:6c63:6f77::/64

# Port Configuration
SMTP_PORT=25
SMTPS_PORT=465
SUBMISSION_PORT=587
IMAP_PORT=143
IMAPS_PORT=993
POP_PORT=110
POPS_PORT=995
SIEVE_PORT=4190

# Web Interface Ports
MAILCOW_HTTP_PORT=8080
MAILCOW_HTTPS_PORT=8443

# Admin Configuration
MAILCOW_ADMIN_USER=admin@fixidesk.help
MAILCOW_ADMIN_PASS=FixiDesk2024!

# SMTP Settings for FixiDesk Services
MAILCOW_SMTP_HOST=mailcow-postfix
MAILCOW_SMTP_PORT=587
MAILCOW_SMTP_USER=noreply@fixidesk.help
MAILCOW_SMTP_PASS=FixiDesk2024!
MAILCOW_SMTP_FROM=noreply@fixidesk.help
MAILCOW_SMTP_FROM_NAME=FixiDesk Support
```

### 2. Docker Compose Services

The following Mailcow services are added to `docker-compose.yml`:

- **mailcow-mysql**: MariaDB database for email accounts and configuration
- **mailcow-redis**: Redis for caching and session management
- **mailcow-postfix**: SMTP server for sending emails
- **mailcow-dovecot**: IMAP/POP3 server for email access
- **mailcow-nginx**: Web server for admin interface
- **mailcow-sogo**: Webmail interface
- **mailcow-php-fpm**: PHP processor for web interface
- **mailcow-clamd**: Antivirus scanner
- **mailcow-rspamd**: Anti-spam filter

### 3. Service Integration

#### Mautic (Marketing Service)
```env
MAILER_DSN=smtp://noreply@fixidesk.help:FixiDesk2024!@mailcow-postfix:587
MAUTIC_MAILER_HOST=mailcow-postfix
MAUTIC_MAILER_PORT=587
MAUTIC_MAILER_USER=noreply@fixidesk.help
MAUTIC_MAILER_PASSWORD=FixiDesk2024!
```

#### Chatwoot (Chat Service)
```env
SMTP_ADDRESS=mailcow-postfix
SMTP_PORT=587
SMTP_USERNAME=noreply@fixidesk.help
SMTP_PASSWORD=FixiDesk2024!
SMTP_DOMAIN=fixidesk.help
SMTP_AUTHENTICATION=plain
SMTP_ENABLE_STARTTLS_AUTO=true
SMTP_TLS=true
```

#### EspoCRM (CRM Service)
```env
ESPO_SMTP_SERVER=mailcow-postfix
ESPO_SMTP_PORT=587
ESPO_SMTP_USERNAME=noreply@fixidesk.help
ESPO_SMTP_PASSWORD=FixiDesk2024!
ESPO_SMTP_SECURITY=tls
ESPO_OUTBOUND_EMAIL_FROM_ADDRESS=noreply@fixidesk.help
ESPO_OUTBOUND_EMAIL_FROM_NAME=FixiDesk Support
```

## Email Accounts

The following email accounts are created automatically:

| Account | Purpose | Password |
|---------|---------|----------|
| admin@fixidesk.help | Administrative emails | FixiDesk2024! |
| noreply@fixidesk.help | System notifications | FixiDesk2024! |
| support@fixidesk.help | Customer support | FixiDesk2024! |
| alerts@fixidesk.help | System alerts | FixiDesk2024! |

## API Integration

### Sending Emails via API

```javascript
// Send email using FixiDesk API
const response = await fetch('/api/email/send', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer your-token'
  },
  body: JSON.stringify({
    to: 'user@example.com',
    templateKey: 'welcome',
    data: {
      name: 'John Doe',
      email: 'user@example.com'
    },
    priority: 'normal'
  })
});
```

### Available Email Templates

- `welcome` - Welcome email for new users
- `passwordReset` - Password reset instructions
- `ticketCreated` - New support ticket notification
- `ticketUpdated` - Ticket update notification
- `ticketResolved` - Ticket resolution notification
- `twoFactorEnabled` - 2FA activation confirmation
- `securityAlert` - Security breach notifications
- `systemAlert` - System status alerts
- `campaignEmail` - Marketing campaign emails

### Email Health Check

```bash
curl http://localhost:3217/api/email/health
```

Response:
```json
{
  "status": "healthy",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

## Starting Services

### Start All Services
```bash
docker-compose up -d
```

### Start Only Mailcow Services
```bash
docker-compose up -d mailcow-mysql mailcow-redis mailcow-postfix mailcow-dovecot mailcow-nginx
```

### Check Service Status
```bash
docker-compose ps | grep mailcow
```

## Web Interface Access

- **Admin Interface**: https://localhost:8443/admin
- **Webmail**: https://localhost:8443
- **HTTP Redirect**: http://localhost:8080 (redirects to HTTPS)

### Default Login
- **Username**: admin@fixidesk.help
- **Password**: FixiDesk2024!

## DNS Configuration

For production deployment, configure these DNS records:

```dns
# A Records
mail.fixidesk.help.    IN  A     YOUR_SERVER_IP

# MX Record
fixidesk.help.         IN  MX    10 mail.fixidesk.help.

# SPF Record
fixidesk.help.         IN  TXT   "v=spf1 mx ~all"

# DKIM Record (generated by Mailcow)
default._domainkey.fixidesk.help. IN TXT "v=DKIM1; k=rsa; p=YOUR_DKIM_KEY"

# DMARC Record
_dmarc.fixidesk.help.  IN  TXT   "v=DMARC1; p=quarantine; rua=mailto:dmarc@fixidesk.help"
```

## SSL/TLS Configuration

Mailcow automatically generates self-signed certificates for development. For production:

1. **Let's Encrypt** (Recommended):
   ```bash
   # Set in mailcow.env
   TLS_FLAVOR=letsencrypt
   ACME_STAGING=0
   ```

2. **Custom Certificates**:
   - Place certificates in `mailcow-config/ssl/`
   - Update docker-compose volumes

## Monitoring and Logs

### View Logs
```bash
# All Mailcow services
docker-compose logs -f mailcow-postfix mailcow-dovecot

# Specific service
docker-compose logs -f mailcow-postfix
```

### Monitor Email Queue
```bash
# Check Postfix queue
docker-compose exec mailcow-postfix postqueue -p

# Flush queue
docker-compose exec mailcow-postfix postfix flush
```

### Email Statistics
Access via web interface at https://localhost:8443/admin

## Troubleshooting

### Common Issues

1. **Port Conflicts**
   ```bash
   # Check port usage
   netstat -tulpn | grep :587
   
   # Stop conflicting services
   sudo systemctl stop postfix
   ```

2. **DNS Resolution**
   ```bash
   # Test DNS
   nslookup mail.fixidesk.help
   dig MX fixidesk.help
   ```

3. **SMTP Connection Test**
   ```bash
   # Test SMTP connectivity
   telnet localhost 587
   # Or using openssl
   openssl s_client -connect localhost:587 -starttls smtp
   ```

4. **Database Connection Issues**
   ```bash
   # Check MySQL logs
   docker-compose logs mailcow-mysql
   
   # Connect to database
   docker-compose exec mailcow-mysql mysql -u root -p mailcow
   ```

### Service Recovery

```bash
# Restart specific service
docker-compose restart mailcow-postfix

# Rebuild and restart
docker-compose up -d --force-recreate mailcow-postfix

# Full reset (WARNING: Data loss)
docker-compose down -v
docker-compose up -d
```

## Security Considerations

1. **Change Default Passwords**: Update all default passwords in production
2. **Firewall Configuration**: Restrict access to necessary ports only
3. **Regular Updates**: Keep Mailcow images updated
4. **Backup Strategy**: Implement regular backups of email data and configuration
5. **SSL Certificates**: Use valid SSL certificates for production

## Backup and Recovery

### Backup Script
```bash
#!/bin/bash
# Backup Mailcow data
docker-compose exec mailcow-mysql mysqldump -u root -p mailcow > backup/mailcow-$(date +%Y%m%d).sql
docker-compose exec mailcow-dovecot tar -czf backup/vmail-$(date +%Y%m%d).tar.gz /var/vmail
```

### Recovery
```bash
# Restore database
docker-compose exec -T mailcow-mysql mysql -u root -p mailcow < backup/mailcow-20240115.sql

# Restore mail data
docker-compose exec mailcow-dovecot tar -xzf backup/vmail-20240115.tar.gz -C /
```

## Performance Tuning

### Resource Limits
Update docker-compose.yml with resource constraints:

```yaml
mailcow-postfix:
  deploy:
    resources:
      limits:
        memory: 512M
        cpus: '0.5'
      reservations:
        memory: 256M
        cpus: '0.25'
```

### Database Optimization
```sql
-- Optimize MySQL for email workload
SET GLOBAL innodb_buffer_pool_size = 1073741824; -- 1GB
SET GLOBAL max_connections = 200;
SET GLOBAL query_cache_size = 67108864; -- 64MB
```

## Integration Testing

### Test Email Delivery
```bash
# Send test email
curl -X POST http://localhost:3217/api/email/send \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-token" \
  -d '{
    "to": "test@example.com",
    "templateKey": "welcome",
    "data": {"name": "Test User"}
  }'
```

### Verify SMTP Authentication
```bash
# Test SMTP auth
python3 -c "
import smtplib
server = smtplib.SMTP('localhost', 587)
server.starttls()
server.login('noreply@fixidesk.help', 'FixiDesk2024!')
print('SMTP authentication successful')
server.quit()
"
```

## Support and Maintenance

- **Documentation**: https://mailcow.github.io/mailcow-dockerized-docs/
- **Community**: https://community.mailcow.email/
- **Updates**: Check for Mailcow updates regularly
- **Monitoring**: Set up monitoring for email delivery rates and system health

---

## Quick Reference

### Important Commands
```bash
# Start Mailcow
docker-compose up -d mailcow-mysql mailcow-redis mailcow-postfix mailcow-dovecot mailcow-nginx

# Check status
docker-compose ps | grep mailcow

# View logs
docker-compose logs -f mailcow-postfix

# Restart service
docker-compose restart mailcow-postfix

# Access web interface
https://localhost:8443
```

### Configuration Files
- `mailcow.env` - Main configuration
- `docker-compose.yml` - Service definitions
- `.env` - FixiDesk SMTP settings
- `smtp-server/mailcow-integration.js` - Email integration

### Default Credentials
- **Admin**: admin@fixidesk.help / FixiDesk2024!
- **SMTP**: noreply@fixidesk.help / FixiDesk2024!
- **Database**: mailcow / mailcowpass123
