@echo off
setlocal
cd /d "%~dp0"
python -B scripts\backup.py
if errorlevel 1 echo Backup did not finish. Keep your previous backups.
pause
