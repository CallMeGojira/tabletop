@echo off
setlocal
title Beyond Evolved - LAN host
if not exist "%~dp0start-tabletop.ps1" goto missing
where powershell.exe >nul 2>nul
if errorlevel 1 goto powershell_missing
echo Starting the LAN host. Your browser will open automatically.
echo Share the Guest address and Room code with your opponent.
echo Keep this window open while playing. Close it to stop the host.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-tabletop.ps1" -LAN
if errorlevel 1 (
  echo The LAN host stopped with an error. See the message above.
  pause
)
exit /b
:missing
echo App files are missing. Extract the complete ZIP before launching.
pause
exit /b 1
:powershell_missing
echo LAN hosting requires Windows PowerShell. Open index.html for offline local play.
pause
exit /b 1
