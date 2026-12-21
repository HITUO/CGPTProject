@echo off
setlocal
cd /d "%~dp0"

set "POWERSHELL=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
if not exist "%POWERSHELL%" (
  echo [SKYBOUND] Windows PowerShell was not found.
  pause
  exit /b 1
)

echo [SKYBOUND] Launching the PowerShell server directly...
echo [SKYBOUND] Do not close this window. Press Ctrl+C to stop the server.
echo.

"%POWERSHELL%" -NoLogo -NoProfile -ExecutionPolicy Bypass -NoExit -File "%~dp0启动 SKYBOUND 服务.ps1"

echo.
echo [SKYBOUND] PowerShell has exited. Press any key to close this window.
pause >nul
endlocal
