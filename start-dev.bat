@echo off
setlocal
cd /d "%~dp0"
node "%~dp0scripts\start-dev.cjs" %*
if errorlevel 1 (
  echo.
  echo Startup failed. See the error above.
  pause
  exit /b 1
)
