@echo off
setlocal
cd /d "%~dp0"
if errorlevel 1 exit /b 1

if /i "%~1"=="--wt-child" goto wt_child

where.exe wt.exe >nul 2>nul
if errorlevel 1 goto separate_windows

echo Opening Clickup Viewer in Windows Terminal...
wt.exe -w 0 new-tab -d "%CD%" --title "Clickup Viewer" --suppressApplicationTitle --tabColor "#B9D9EB" cmd.exe /d /k call "%~f0" --wt-child %*
if errorlevel 1 (
  echo Could not open the Clickup Viewer tab.
  pause
  exit /b 1
)
exit /b 0

:separate_windows
title Clickup Viewer
echo Windows Terminal was not found; this console cannot set a tab background color.
node "%~dp0scripts\start-dev.cjs" %*
goto handle_error

:wt_child
shift
title Clickup Viewer
node "%~dp0scripts\start-dev.cjs" %1 %2 %3 %4 %5 %6 %7 %8 %9

:handle_error
if errorlevel 1 (
  echo.
  echo Startup failed. See the error above.
  pause
  exit /b 1
)
