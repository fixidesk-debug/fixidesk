@echo off
echo Setting up FixiDesk Native Databases...

echo.
echo This script will help you set up PostgreSQL databases for FixiDesk services.
echo Make sure PostgreSQL is installed and running on your system.
echo.

set /p POSTGRES_USER=Enter PostgreSQL superuser (default: postgres): 
if "%POSTGRES_USER%"=="" set POSTGRES_USER=postgres

set /p POSTGRES_HOST=Enter PostgreSQL host (default: localhost): 
if "%POSTGRES_HOST%"=="" set POSTGRES_HOST=localhost

set /p POSTGRES_PORT=Enter PostgreSQL port (default: 5432): 
if "%POSTGRES_PORT%"=="" set POSTGRES_PORT=5432

echo.
echo Creating databases and users...

echo [1/4] Creating FixiDesk main database...
psql -h %POSTGRES_HOST% -p %POSTGRES_PORT% -U %POSTGRES_USER% -c "CREATE DATABASE fixidesk;" 2>nul
if %ERRORLEVEL% neq 0 echo Database 'fixidesk' may already exist, continuing...

echo [2/4] Creating CRM database and user...
psql -h %POSTGRES_HOST% -p %POSTGRES_PORT% -U %POSTGRES_USER% -c "CREATE USER espocrm WITH PASSWORD 'crmpass123';" 2>nul
psql -h %POSTGRES_HOST% -p %POSTGRES_PORT% -U %POSTGRES_USER% -c "CREATE DATABASE espocrm OWNER espocrm;" 2>nul
psql -h %POSTGRES_HOST% -p %POSTGRES_PORT% -U %POSTGRES_USER% -c "GRANT ALL PRIVILEGES ON DATABASE espocrm TO espocrm;" 2>nul

echo [3/4] Creating Marketing database and user...
psql -h %POSTGRES_HOST% -p %POSTGRES_PORT% -U %POSTGRES_USER% -c "CREATE USER mautic WITH PASSWORD 'mauticpass123';" 2>nul
psql -h %POSTGRES_HOST% -p %POSTGRES_PORT% -U %POSTGRES_USER% -c "CREATE DATABASE mautic OWNER mautic;" 2>nul
psql -h %POSTGRES_HOST% -p %POSTGRES_PORT% -U %POSTGRES_USER% -c "GRANT ALL PRIVILEGES ON DATABASE mautic TO mautic;" 2>nul

echo [4/4] Creating Chat database...
psql -h %POSTGRES_HOST% -p %POSTGRES_PORT% -U %POSTGRES_USER% -c "CREATE DATABASE chat_production;" 2>nul
if %ERRORLEVEL% neq 0 echo Database 'chat_production' may already exist, continuing...

echo.
echo ✅ Database setup completed!
echo.
echo Database Summary:
echo - Main DB: fixidesk (user: %POSTGRES_USER%)
echo - CRM DB: espocrm (user: espocrm)
echo - Marketing DB: mautic (user: mautic)
echo - Chat DB: chat_production (user: %POSTGRES_USER%)
echo.
echo Next: Run start-all-services.bat to start all services

pause
