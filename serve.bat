@echo off
echo 🚀 Starting Murmuration Simulation Server...
echo.

REM Try Python 3 first
python -c "import sys; print('Python', sys.version)" >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ Using Python 3
    python serve.py
    goto :end
)

REM Try Node.js with http-server
where node >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ Using Node.js http-server
    npx http-server . -p 8000 -o
    goto :end
)

REM Try PHP built-in server
where php >nul 2>&1
if %errorlevel% equ 0 (
    echo ✅ Using PHP built-in server
    php -S localhost:8000
    goto :end
)

echo ❌ No suitable server found. Please install one of:
echo   - Python 3 (recommended)
echo   - Node.js (npm install -g http-server)
echo   - PHP
echo.
echo 💡 Alternative: Use VSCode Live Server extension
pause

:end