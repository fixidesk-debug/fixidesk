@echo off
echo Stopping FixiDesk Native Services...

echo.
echo Stopping all FixiDesk services...

echo [1/8] Stopping Redis Server...
taskkill /f /im redis-server.exe 2>nul

echo [2/8] Stopping Node.js services...
taskkill /f /im node.exe 2>nul

echo [3/8] Stopping PHP services...
taskkill /f /im php.exe 2>nul

echo [4/8] Stopping Ruby/Rails services...
taskkill /f /im ruby.exe 2>nul

echo [5/8] Stopping any remaining FixiDesk processes...
for /f "tokens=2" %%i in ('tasklist /fi "windowtitle eq API Service*" /fo csv ^| find /v "INFO"') do taskkill /f /pid %%i 2>nul
for /f "tokens=2" %%i in ('tasklist /fi "windowtitle eq Chat Service*" /fo csv ^| find /v "INFO"') do taskkill /f /pid %%i 2>nul
for /f "tokens=2" %%i in ('tasklist /fi "windowtitle eq CRM Service*" /fo csv ^| find /v "INFO"') do taskkill /f /pid %%i 2>nul
for /f "tokens=2" %%i in ('tasklist /fi "windowtitle eq Marketing Service*" /fo csv ^| find /v "INFO"') do taskkill /f /pid %%i 2>nul
for /f "tokens=2" %%i in ('tasklist /fi "windowtitle eq AI Orchestrator*" /fo csv ^| find /v "INFO"') do taskkill /f /pid %%i 2>nul
for /f "tokens=2" %%i in ('tasklist /fi "windowtitle eq Automation Service*" /fo csv ^| find /v "INFO"') do taskkill /f /pid %%i 2>nul
for /f "tokens=2" %%i in ('tasklist /fi "windowtitle eq SMTP Server*" /fo csv ^| find /v "INFO"') do taskkill /f /pid %%i 2>nul

echo.
echo ✅ All FixiDesk services stopped!
echo.
echo Note: PostgreSQL and other system services were not stopped.
echo To restart services, run: start-all-services.bat

pause
