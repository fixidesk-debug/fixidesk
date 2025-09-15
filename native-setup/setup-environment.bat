@echo off
echo Setting up FixiDesk Native Environment Configuration...

cd /d "%~dp0\.."

echo.
echo Creating native environment configuration...

(
echo # FixiDesk Native Server Configuration
echo # Database Configuration
echo DATABASE_URL=postgresql://postgres:postgres@localhost:5432/fixidesk
echo SUPABASE_URL=http://localhost:5434
echo SUPABASE_ANON_KEY=your_supabase_anon_key
echo SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_key
echo.
echo # Service URLs ^(Native Deployment^)
echo API_SERVICE_URL=http://localhost:3217
echo AUTOMATION_SERVICE_URL=http://localhost:3001
echo AI_ORCHESTRATOR_URL=http://localhost:8888
echo CHAT_SERVICE_URL=http://localhost:3000
echo CRM_SERVICE_URL=http://localhost:8083
echo MARKETING_SERVICE_URL=http://localhost:8084
echo SMTP_SERVICE_URL=http://localhost:587
echo.
echo # Database Connections
echo CRM_DB_HOST=localhost
echo CRM_DB_PORT=5432
echo CRM_DB_NAME=espocrm
echo CRM_DB_USER=espocrm
echo CRM_DB_PASSWORD=crmpass123
echo.
echo MARKETING_DB_HOST=localhost
echo MARKETING_DB_PORT=5432
echo MARKETING_DB_NAME=mautic
echo MARKETING_DB_USER=mautic
echo MARKETING_DB_PASSWORD=mauticpass123
echo.
echo CHAT_DB_HOST=localhost
echo CHAT_DB_PORT=5432
echo CHAT_DB_NAME=chat_production
echo CHAT_DB_USER=postgres
echo CHAT_DB_PASSWORD=postgres
echo.
echo # Redis Configuration
echo REDIS_URL=redis://localhost:6379
echo REDIS_HOST=localhost
echo REDIS_PORT=6379
echo.
echo # Application Configuration
echo NODE_ENV=production
echo RAILS_ENV=production
echo SYMFONY_ENV=prod
echo.
echo # Security
echo SECRET_KEY_BASE=your_secret_key_base_here_change_this_in_production
echo JWT_SECRET=your_jwt_secret_here_change_this_in_production
echo.
echo # Admin Credentials
echo CRM_ADMIN_USERNAME=admin
echo CRM_ADMIN_PASSWORD=admin123
echo MARKETING_ADMIN_USERNAME=admin
echo MARKETING_ADMIN_PASSWORD=admin123
echo.
echo # Storage Configuration
echo STORAGE_ACCESS_KEY=minioadmin
echo STORAGE_SECRET_KEY=minioadmin
echo STORAGE_ENDPOINT=http://localhost:9000
echo.
echo # Ports
echo API_PORT=3217
echo AUTOMATION_PORT=3001
echo AI_PORT=8888
echo CHAT_PORT=3000
echo CRM_PORT=8083
echo MARKETING_PORT=8084
echo SMTP_PORT=587
echo REDIS_PORT=6379
echo POSTGRES_PORT=5432
) > .env.native

echo.
echo ✅ Native environment configuration created in .env.native
echo.
echo ⚠️  IMPORTANT SECURITY NOTES:
echo 1. Change all default passwords before production use
echo 2. Generate secure JWT secrets
echo 3. Configure proper database credentials
echo 4. Set up SSL certificates for production
echo.
echo Next: Run setup-databases.bat to configure databases

pause
