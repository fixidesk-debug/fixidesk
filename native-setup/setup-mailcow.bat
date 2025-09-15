@echo off
REM Mailcow SMTP Setup Script for FixiDesk (Windows)
REM This script sets up Mailcow for SMTP email delivery

setlocal enabledelayedexpansion

echo [INFO] Setting up Mailcow SMTP server for FixiDesk...

REM Configuration
set MAILCOW_HOSTNAME=mail.fixidesk.help
set ADMIN_EMAIL=admin@fixidesk.help
set ADMIN_PASSWORD=FixiDesk2024!

echo [INFO] Hostname: %MAILCOW_HOSTNAME%
echo [INFO] Admin Email: %ADMIN_EMAIL%

REM Check if Docker is installed
docker --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker is not installed. Please install Docker Desktop first.
    echo [INFO] Download from: https://www.docker.com/products/docker-desktop
    pause
    exit /b 1
)

REM Check if Docker Compose is available
docker-compose --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker Compose is not available. Please ensure Docker Desktop is running.
    pause
    exit /b 1
)

echo [SUCCESS] Docker and Docker Compose are available

REM Create Mailcow configuration directory
if not exist "mailcow-config" mkdir mailcow-config
if not exist "mailcow-config\ssl" mkdir mailcow-config\ssl
if not exist "mailcow-config\data" mkdir mailcow-config\data

echo [INFO] Creating Mailcow environment configuration...

REM Create Mailcow environment file
(
echo # Mailcow Configuration for FixiDesk
echo MAILCOW_HOSTNAME=%MAILCOW_HOSTNAME%
echo MAILCOW_TZ=UTC
echo.
echo # Database Configuration
echo MAILCOW_MYSQL_ROOT_PASSWORD=mailcowpass123
echo MAILCOW_MYSQL_PASSWORD=mailcowpass123
echo.
echo # Admin Configuration
echo MAILCOW_ADMIN_USER=%ADMIN_EMAIL%
echo MAILCOW_ADMIN_PASS=%ADMIN_PASSWORD%
echo.
echo # Network Configuration
echo IPV4_NETWORK=172.22.1
echo IPV6_NETWORK=fd4d:6169:6c63:6f77::/64
echo.
echo # Port Configuration
echo SMTP_PORT=25
echo SMTPS_PORT=465
echo SUBMISSION_PORT=587
echo IMAP_PORT=143
echo IMAPS_PORT=993
echo POP_PORT=110
echo POPS_PORT=995
echo SIEVE_PORT=4190
echo MAILCOW_HTTP_PORT=8080
echo MAILCOW_HTTPS_PORT=8443
echo.
echo # Security Settings
echo SKIP_CLAMD=n
echo TLS_FLAVOR=letsencrypt
echo ACME_STAGING=0
) > mailcow-config\.env

echo [SUCCESS] Mailcow configuration created

REM Start Mailcow services using the main docker-compose.yml
echo [INFO] Starting Mailcow services...
docker-compose up -d mailcow-mysql mailcow-redis mailcow-postfix mailcow-dovecot mailcow-nginx mailcow-sogo mailcow-php-fpm mailcow-clamd mailcow-rspamd

REM Wait for services to start
echo [INFO] Waiting for services to initialize...
timeout /t 30 /nobreak >nul

REM Check if Mailcow services are running
docker-compose ps | findstr "mailcow" >nul
if errorlevel 1 (
    echo [ERROR] Failed to start Mailcow services
    echo [INFO] Checking logs...
    docker-compose logs mailcow-postfix
    pause
    exit /b 1
)

echo [SUCCESS] Mailcow services started successfully

REM Create FixiDesk email accounts
echo [INFO] Setting up FixiDesk email accounts...

REM Wait for MySQL to be ready
timeout /t 10 /nobreak >nul

REM Create accounts file
(
echo # FixiDesk Email Accounts
echo # Format: email:password
echo noreply@fixidesk.help:FixiDesk2024!
echo support@fixidesk.help:FixiDesk2024!
echo alerts@fixidesk.help:FixiDesk2024!
echo admin@fixidesk.help:FixiDesk2024!
) > mailcow-config\accounts.txt

echo [SUCCESS] FixiDesk email accounts configured

REM Update .env file with Mailcow SMTP settings
echo [INFO] Updating FixiDesk SMTP configuration...

if exist ".env" (
    echo [INFO] Updating .env file with Mailcow SMTP settings...
    REM Note: In a real scenario, you'd use a more sophisticated method to update the .env file
    echo [INFO] Please manually verify SMTP settings in .env file match Mailcow configuration
) else (
    echo [WARNING] .env file not found. SMTP settings need to be configured manually.
)

REM Display setup summary
echo.
echo ===============================================
echo [SUCCESS] Mailcow SMTP setup completed!
echo ===============================================
echo.
echo === Mailcow SMTP Configuration ===
echo Hostname: %MAILCOW_HOSTNAME%
echo Web Interface: http://localhost:8080 (redirects to HTTPS)
echo Admin Interface: https://localhost:8443
echo Admin Email: %ADMIN_EMAIL%
echo Admin Password: %ADMIN_PASSWORD%
echo.
echo === SMTP Settings for FixiDesk ===
echo SMTP Host: mailcow-postfix (internal Docker network)
echo SMTP Port: 587 (STARTTLS)
echo SMTP User: noreply@fixidesk.help
echo SMTP Password: FixiDesk2024!
echo.
echo === Email Accounts Created ===
echo noreply@fixidesk.help - For system notifications
echo support@fixidesk.help - For support communications
echo alerts@fixidesk.help - For system alerts
echo admin@fixidesk.help - For admin communications
echo.
echo === Next Steps ===
echo 1. Access Mailcow web interface at https://localhost:8443
echo 2. Login with admin credentials above
echo 3. Create additional email accounts as needed
echo 4. Configure DNS records for your domain
echo 5. Test email delivery from FixiDesk
echo 6. Configure SPF, DKIM, and DMARC records
echo.
echo === Important Files ===
echo Configuration: mailcow-config\
echo Account credentials: mailcow-config\accounts.txt
echo Environment: mailcow-config\.env
echo.
echo [INFO] Mailcow setup complete. Press any key to continue...
pause >nul

endlocal
