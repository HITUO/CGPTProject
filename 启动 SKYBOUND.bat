@echo off
cd /d "%~dp0"

echo [SKYBOUND] Starting Windows PowerShell...
echo [SKYBOUND] Keep this window open. Press Ctrl+C to stop.
echo.

powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -NoExit -File "%~dp0启动 SKYBOUND 服务.ps1"

echo.
echo [SKYBOUND] PowerShell has exited.
pause
