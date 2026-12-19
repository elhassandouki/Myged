@echo off
rem ESEFA GED - retire la tache Windows du planificateur Laravel.
schtasks /Delete /TN "ESEFA GED - planificateur" /F
echo.
pause
