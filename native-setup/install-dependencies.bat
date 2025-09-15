@echo off
echo Installing FixiDesk Native Server Dependencies...

echo.
echo [1/8] Installing Node.js dependencies for main application...
cd /d "%~dp0\.."
call npm install

echo.
echo [2/8] Installing API service dependencies...
cd /d "%~dp0\..\api"
call npm install

echo.
echo [3/8] Installing Automation service dependencies...
cd /d "%~dp0\..\automation-service"
call npm install

echo.
echo [4/8] Installing AI Orchestrator dependencies...
cd /d "%~dp0\..\ai-orchestrator"
call npm install

echo.
echo [5/8] Installing SMTP server dependencies...
cd /d "%~dp0\..\smtp-server"
call npm install

echo.
echo [6/8] Installing Chat service dependencies (Ruby/Rails)...
cd /d "%~dp0\..\chat-service"
call bundle install

echo.
echo [7/8] Installing CRM service dependencies (PHP/Composer)...
cd /d "%~dp0\..\CRM"
call composer install --no-dev --optimize-autoloader

echo.
echo [8/8] Installing Marketing service dependencies (PHP/Composer)...
cd /d "%~dp0\..\marketing"
call composer install --no-dev --optimize-autoloader

echo.
echo ✅ All dependencies installed successfully!
echo.
echo Next steps:
echo 1. Configure databases (run setup-databases.bat)
echo 2. Configure environment variables (run setup-environment.bat)
echo 3. Start all services (run start-all-services.bat)

pause
