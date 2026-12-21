@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

set "PS=%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe"
if not exist "%PS%" (
  echo [SKYBOUND] Windows PowerShell was not found.
  pause
  exit /b 1
)

echo [SKYBOUND] Starting the local server in a separate window...
echo [SKYBOUND] If startup fails, the PowerShell window will remain open with the error.
start "SKYBOUND Local Server" "%PS%" -NoLogo -NoProfile -ExecutionPolicy Bypass -NoExit -File "%~dp0启动 SKYBOUND 服务.ps1"

timeout /t 3 /nobreak >nul
start "" "http://127.0.0.1:8000/"

echo.
echo [SKYBOUND] Browser launch requested.
echo [SKYBOUND] Keep the PowerShell server window open.
echo If the page cannot be reached, read the server window.
pause
endlocal
