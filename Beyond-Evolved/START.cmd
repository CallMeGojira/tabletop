@echo off
setlocal
title Beyond Evolved
:menu
cls
echo.
echo   BEYOND EVOLVED
echo   -------------------------------
echo   1. Play locally on this computer
echo   2. Host a two-player LAN game
echo   3. Open offline table - no launcher
echo   4. Exit
echo.
echo   LAN guests open the host's address in their browser.
echo   Keep the launcher window open while playing.
echo.
choice /c 1234 /n /m "Choose 1, 2, 3 or 4: "
if errorlevel 4 exit /b 0
if errorlevel 3 goto offline
if errorlevel 2 goto host
if errorlevel 1 goto local
exit /b 1
:local
call "%~dp0Start Beyond Evolved.cmd"
goto menu
:host
call "%~dp0Host LAN Game.cmd"
goto menu
:offline
if not exist "%~dp0index.html" (
  echo App files are missing. Extract the complete ZIP before launching.
  pause
  goto menu
)
start "" "%~dp0index.html"
exit /b 0
