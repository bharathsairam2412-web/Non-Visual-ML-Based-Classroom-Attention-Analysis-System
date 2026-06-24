@echo off
title Classroom Attention Analyzer
color 0A

echo.
echo  ============================================
echo    Classroom Attention Analyzer
echo  ============================================
echo.

:: Find Local IP Address
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr "IPv4 Address"') do (
    set IP=%%a
)
:: Trim leading space from IP
set IP=%IP:~1%

echo   [INFO] Local IP Address detected: %IP%
echo.
echo   To open on your Mobile Phone:
echo   Make sure your phone is on the SAME Wi-Fi as this PC.
echo   Type this URL in your mobile browser:
echo.
echo   http://%IP%:5000
echo.
echo  ============================================
echo.
echo   Starting server, please wait...
echo.

:: Change to the folder where this batch file lives
cd /d "%~dp0"

:: Use the project's own Python (conda env)
set PYTHON="%~dp0.conda\python.exe"

:: Start Flask server in a new window (keeps running in background)
:: We use host='0.0.0.0' in app.py to allow external connections
start "Flask Server" cmd /k "%PYTHON% app.py"

:: Give Flask 2 seconds to boot up
timeout /t 2 /nobreak >nul

:: Open on local browser too
start "" "http://127.0.0.1:5000"

echo.
echo   TIP: Close the "Flask Server" window to stop the server.
echo.
pause
