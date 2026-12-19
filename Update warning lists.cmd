@echo off
setlocal
cd /d "%~dp0"
if not exist node_modules\tldts\package.json (
 echo Start this updater in the full local Aegis folder.
 pause
 exit /b 1
)
echo U updates the warning lists from CERT Polska and PhishDestroy.
echo R restores the previous local lists. Q exits without changes.
choice /c URQ /n /m "Select U, R or Q "
if errorlevel 3 exit /b 0
if errorlevel 2 (
 call npm.cmd run restore:lists
) else (
 call npm.cmd run update:lists
)
if errorlevel 1 (
 echo Update failed. Check the message above before trying again.
) else (
 echo Close and reopen Aegis. Reload the unpacked Guard extension if installed.
)
pause
