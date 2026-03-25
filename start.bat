@echo off
title Space Weather Situational Awareness Console
color 0B

echo.
echo  ================================================
echo     🛰️  SPACE WEATHER SITUATIONAL AWARENESS  🛰️
echo  ================================================
echo.

:: Check if Python is installed
python --version >nul 2>&1
if errorlevel 1 (
    echo  [ERROR] Python is not installed!
    echo  Please install Python from https://www.python.org/downloads/
    echo.
    pause
    exit /b 1
)

echo  [INFO] Python found!
echo.

:: Check if .env exists, if not copy from example
if not exist "backend\.env" (
    if exist "backend\.env.example" (
        echo  [INFO] Creating .env from .env.example...
        copy "backend\.env.example" "backend\.env" >nul
    )
)

:: Install dependencies if needed
echo  [INFO] Checking Python dependencies...
cd backend
pip install -r requirements.txt -q
cd ..
echo  [OK] Dependencies installed!
echo.

echo  ================================================
echo    Starting servers...
echo  ================================================
echo.
echo  Backend:  http://localhost:5000
echo  Frontend: http://localhost:8080
echo.
echo  Press Ctrl+C to stop the servers
echo  ================================================
echo.

:: Start backend in new window
start "Backend Server" cmd /k "cd backend && python app.py"

:: Wait a moment for backend to start
timeout /t 2 /nobreak >nul

:: Start frontend in new window
start "Frontend Server" cmd /k "cd frontend && python -m http.server 8080"

:: Wait and open browser
timeout /t 3 /nobreak >nul

echo  [INFO] Opening dashboard in browser...
start http://localhost:8080

echo.
echo  Servers are running! Close this window when done.
echo.
pause
