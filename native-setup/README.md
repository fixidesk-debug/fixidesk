# FixiDesk Native Server Deployment

This guide helps you run FixiDesk directly on your server without Docker containers.

## Prerequisites

Before starting, ensure you have the following installed on your server:

- **Node.js** (v18 or higher) - [Download](https://nodejs.org/)
- **PostgreSQL** (v14 or higher) - [Download](https://www.postgresql.org/download/)
- **Redis** (v7 or higher) - [Download](https://redis.io/download/)
- **PHP** (v8.1 or higher) with extensions: pdo, pdo_pgsql, mbstring, xml, curl
- **Ruby** (v3.0 or higher) with Rails - [Install Guide](https://rubyonrails.org/install)
- **Composer** (PHP package manager) - [Download](https://getcomposer.org/)

## Quick Start

### 1. Install Dependencies
```bash
cd native-setup
./install-dependencies.bat
```

### 2. Setup Environment
```bash
./setup-environment.bat
```

### 3. Configure Databases
```bash
./setup-databases.bat
```

### 4. Start All Services
```bash
./start-all-services.bat
```

### 5. Start Frontend
```bash
cd ..
npm run dev
```

## Service Architecture

| Service | Port | Technology | Purpose |
|---------|------|------------|---------|
| Frontend | 8080 | Vite/React | Main UI |
| API | 3217 | Node.js | Core API |
| Chat | 3000 | Ruby/Rails | Chat & messaging |
| CRM | 8083 | PHP | Customer management |
| Marketing | 8084 | PHP | Email campaigns |
| AI Orchestrator | 8888 | Node.js | AI automation |
| Automation | 3001 | Node.js | Workflow automation |
| SMTP | 587 | Node.js | Email delivery |
| Redis | 6379 | Redis | Caching & sessions |
| PostgreSQL | 5432 | PostgreSQL | Database |

## Configuration

### Environment Variables

The setup creates `.env.native` with all required configuration. Key variables:

```env
# Database
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/fixidesk
CRM_DB_HOST=localhost
MARKETING_DB_HOST=localhost
CHAT_DB_HOST=localhost

# Service URLs
API_SERVICE_URL=http://localhost:3217
CHAT_SERVICE_URL=http://localhost:3000
CRM_SERVICE_URL=http://localhost:8083
MARKETING_SERVICE_URL=http://localhost:8084

# Redis
REDIS_URL=redis://localhost:6379
```

### Database Setup

The system creates these databases:
- `fixidesk` - Main application database
- `espocrm` - CRM data (user: espocrm)
- `mautic` - Marketing data (user: mautic)  
- `chat_production` - Chat data

## Management Commands

### Check Service Status
```bash
./check-services.bat
```

### Stop All Services
```bash
./stop-all-services.bat
```

### Restart Services
```bash
./stop-all-services.bat
./start-all-services.bat
```

## Troubleshooting

### Common Issues

1. **Port Already in Use**
   - Check which process is using the port: `netstat -ano | findstr :PORT`
   - Kill the process or change the port in configuration

2. **Database Connection Failed**
   - Ensure PostgreSQL is running: `pg_isready -h localhost -p 5432`
   - Check database credentials in `.env.native`
   - Verify databases exist: `psql -l`

3. **Redis Connection Failed**
   - Start Redis: `redis-server --port 6379`
   - Test connection: `redis-cli ping`

4. **Service Won't Start**
   - Check logs in the service terminal windows
   - Verify all dependencies are installed
   - Check port availability

### Service Logs

Each service runs in its own terminal window. To view logs:
- Look at the terminal windows opened by `start-all-services.bat`
- Or run services individually for detailed debugging

### Individual Service Commands

```bash
# API Service
cd api && npm start

# Chat Service  
cd chat-service && rails server -p 3000 -e production

# CRM Service
cd CRM && php -S localhost:8083 -t public

# Marketing Service
cd marketing && php -S localhost:8084 -t public

# AI Orchestrator
cd ai-orchestrator && npm start

# Automation Service
cd automation-service && npm start
```

## Production Considerations

### Security
- Change default passwords in `.env.native`
- Generate secure JWT secrets
- Configure SSL certificates
- Set up firewall rules
- Use environment-specific database credentials

### Performance
- Configure PostgreSQL for production workload
- Set up Redis persistence
- Configure PHP OPcache
- Use process managers (PM2, systemd)
- Set up load balancing if needed

### Monitoring
- Set up service monitoring (systemd, PM2)
- Configure log rotation
- Monitor database performance
- Set up health checks
- Configure alerting

### Backup
- Regular database backups
- File system backups for uploads
- Configuration backups
- Test restore procedures

## Process Management

For production, consider using process managers:

### PM2 (Node.js services)
```bash
npm install -g pm2
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

### systemd (Linux services)
Create service files in `/etc/systemd/system/` for each service.

## Support

If you encounter issues:
1. Check the troubleshooting section above
2. Review service logs in terminal windows
3. Verify all prerequisites are installed
4. Check network connectivity between services
5. Ensure all databases are accessible

The native deployment provides the same functionality as the Docker version but with direct server access for easier debugging and customization.
