@echo off
setlocal
title Beyond Evolved - Local play
if not exist "%~dp0start-tabletop.ps1" goto missing
where powershell.exe >nul 2>nul
if errorlevel 1 goto powershell_missing
echo Starting Beyond Evolved. Your browser will open automatically.
echo Keep this window open while playing. Close it to stop the launcher.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-tabletop.ps1"
if errorlevel 1 (
  echo The local launcher stopped with an error. See the message above.
  pause
)
exit /b
:missing
echo App files are missing. Extract the complete ZIP before launching.
pause
exit /b 1
:powershell_missing
echo Windows PowerShell is unavailable. Open index.html for offline local play.
pause
exit /b 1
