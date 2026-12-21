@echo off
setlocal
cd /d "%~dp0"
echo SKYBOUND: launching local server...
echo Keep this window open. Press Ctrl+C to stop.
echo.
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -NoExit -File "%~dp0skybound-server.ps1"
echo.
echo SKYBOUND: PowerShell has exited.
pause
endlocal
