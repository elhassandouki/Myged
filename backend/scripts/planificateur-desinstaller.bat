@echo off
rem E-docyra - retire la tache Windows du planificateur Laravel.
schtasks /Delete /TN "E-docyra - planificateur" /F
rem Ancien nom de la tache, s'il existe encore
schtasks /Delete /TN "ESEFA GED - planificateur" /F >nul 2>&1
echo.
pause
