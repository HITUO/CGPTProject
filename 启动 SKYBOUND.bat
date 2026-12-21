@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

where powershell.exe >nul 2>nul
if errorlevel 1 (
  echo [SKYBOUND] 未找到 Windows PowerShell。
  pause
  exit /b 1
)

echo [SKYBOUND] 正在使用 Windows 自带的 PowerShell 启动本地服务...
start "SKYBOUND Local Server" powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0启动 SKYBOUND 服务.ps1"
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8000/"

echo.
echo [SKYBOUND] 浏览器已打开。请保持本地服务窗口运行。
echo 关闭 PowerShell 服务窗口即可停止服务。
endlocal
