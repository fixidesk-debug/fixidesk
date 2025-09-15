@echo off
echo Checking FixiDesk Native Services Status...

echo.
echo Service Health Check:
echo =====================

echo [1/8] API Service (Port 3217)...
curl -s http://localhost:3217/health >nul 2>&1
if %ERRORLEVEL% equ 0 (
    echo ✅ API Service: RUNNING
) else (
    echo ❌ API Service: NOT RUNNING
)

echo [2/8] Chat Service (Port 3000)...
curl -s http://localhost:3000 >nul 2>&1
if %ERRORLEVEL% equ 0 (
    echo ✅ Chat Service: RUNNING
) else (
    echo ❌ Chat Service: NOT RUNNING
)

echo [3/8] CRM Service (Port 8083)...
curl -s http://localhost:8083 >nul 2>&1
if %ERRORLEVEL% equ 0 (
    echo ✅ CRM Service: RUNNING
) else (
    echo ❌ CRM Service: NOT RUNNING
)

echo [4/8] Marketing Service (Port 8084)...
curl -s http://localhost:8084 >nul 2>&1
if %ERRORLEVEL% equ 0 (
    echo ✅ Marketing Service: RUNNING
) else (
    echo ❌ Marketing Service: NOT RUNNING
)

echo [5/8] AI Orchestrator (Port 8888)...
curl -s http://localhost:8888/health >nul 2>&1
if %ERRORLEVEL% equ 0 (
    echo ✅ AI Orchestrator: RUNNING
) else (
    echo ❌ AI Orchestrator: NOT RUNNING
)

echo [6/8] Automation Service (Port 3001)...
curl -s http://localhost:3001/health >nul 2>&1
if %ERRORLEVEL% equ 0 (
    echo ✅ Automation Service: RUNNING
) else (
    echo ❌ Automation Service: NOT RUNNING
)

echo [7/8] Redis (Port 6379)...
redis-cli ping >nul 2>&1
if %ERRORLEVEL% equ 0 (
    echo ✅ Redis: RUNNING
) else (
    echo ❌ Redis: NOT RUNNING
)

echo [8/8] PostgreSQL (Port 5432)...
pg_isready -h localhost -p 5432 >nul 2>&1
if %ERRORLEVEL% equ 0 (
    echo ✅ PostgreSQL: RUNNING
) else (
    echo ❌ PostgreSQL: NOT RUNNING
)

echo.
echo Frontend Development Server:
echo Run 'npm run dev' to start the frontend on http://localhost:8080

pause
