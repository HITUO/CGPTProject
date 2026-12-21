@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

where py >nul 2>nul
if not errorlevel 1 goto use_py

where python >nul 2>nul
if not errorlevel 1 goto use_python

echo.
echo [SKYBOUND] 未检测到 Python 3，无法自动启动本地网页服务。
echo 请安装 Python 3，或在 VS Code 中安装 Live Server 扩展。
echo 安装后重新双击本文件即可。
echo.
pause
exit /b 1

:use_py
echo [SKYBOUND] 正在启动本地服务...
start "SKYBOUND Local Server" cmd /k "cd /d ""%~dp0"" && py -3 -m http.server 8000 --bind 127.0.0.1"
goto open_browser

:use_python
echo [SKYBOUND] 正在启动本地服务...
start "SKYBOUND Local Server" cmd /k "cd /d ""%~dp0"" && python -m http.server 8000 --bind 127.0.0.1"

:open_browser
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8000/"
echo.
echo [SKYBOUND] 浏览器已打开。请保持“SKYBOUND Local Server”窗口运行。
echo 关闭该窗口即可停止本地服务。
endlocal
