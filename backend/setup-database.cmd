@echo off
rem Double-click this file to connect ProjectFlow to your PostgreSQL database (one-time setup).
cd /d "%~dp0"
call npm run db:configure
echo.
pause
