@echo off
setlocal
cd /d "%~dp0"
if not exist dist\index.html (
 echo Build Aegis with npm run build first.
 pause
 exit /b 1
)
echo Starting Aegis at http://127.0.0.1:4175/
echo Keep this window open while using the full checker.
node scripts\serve.mjs --open
if errorlevel 1 pause
