@echo off
echo Starting WhatsApp Clone...
echo.
echo Checking for Node.js...

node --version >nul 2>&1
if %errorlevel% == 0 (
    echo Node.js found! Starting full server...
    echo.
    echo Installing dependencies...
    npm install
    echo.
    echo Starting development server...
    npm run dev
) else (
    echo Node.js not found. Starting simple demo server...
    echo.
    echo Please install Node.js from https://nodejs.org/ for full features.
    echo.
    node simple-server.js
)

pause
