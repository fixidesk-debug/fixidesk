@echo off
echo Starting FixiDesk Native Services...

cd /d "%~dp0\.."

echo.
echo Loading environment configuration...
if exist .env.native (
    echo Using .env.native configuration
    copy .env.native .env >nul
) else (
    echo ⚠️  .env.native not found! Run setup-environment.bat first
    pause
    exit /b 1
)

echo.
echo Starting services in background...

echo [1/8] Starting Redis Server...
start "Redis Server" redis-server --port 6379 --appendonly yes

echo [2/8] Starting SMTP Server...
cd /d "%~dp0\..\smtp-server"
start "SMTP Server" cmd /c "npm start"

echo [3/8] Starting API Service...
cd /d "%~dp0\..\api"
start "API Service" cmd /c "npm start"

echo [4/8] Starting Automation Service...
cd /d "%~dp0\..\automation-service"
start "Automation Service" cmd /c "npm start"

echo [5/8] Starting AI Orchestrator...
cd /d "%~dp0\..\ai-orchestrator"
start "AI Orchestrator" cmd /c "npm start"

echo [6/8] Starting Chat Service (Rails)...
cd /d "%~dp0\..\chat-service"
start "Chat Service" cmd /c "rails server -p 3000 -e production"

echo [7/8] Starting CRM Service (PHP)...
cd /d "%~dp0\..\CRM"
start "CRM Service" cmd /c "php -S localhost:8083 -t public"

echo [8/8] Starting Marketing Service (PHP)...
cd /d "%~dp0\..\marketing"
start "Marketing Service" cmd /c "php -S localhost:8084 -t public"

echo.
echo ✅ All services started!
echo.
echo Service URLs:
echo - Frontend: http://localhost:8080 (run 'npm run dev' separately)
echo - API: http://localhost:3217
echo - Chat: http://localhost:3000
echo - CRM: http://localhost:8083
echo - Marketing: http://localhost:8084
echo - AI Orchestrator: http://localhost:8888
echo - Automation: http://localhost:3001
echo - SMTP: localhost:587
echo.
echo To start the frontend, run: npm run dev
echo To stop all services, run: stop-all-services.bat

pause
