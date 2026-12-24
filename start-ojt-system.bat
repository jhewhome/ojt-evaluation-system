@echo off
title OJT Evaluation System
cd /d "%~dp0"
set "PATH=%PATH%;C:\Program Files\nodejs"
echo Starting OJT Evaluation System...
echo When it says Ready, open http://localhost:3000 in your browser.
echo Leave this window open while using the system.
echo.
start "" http://localhost:3000
npm run dev
pause
