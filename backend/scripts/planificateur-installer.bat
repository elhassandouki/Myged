@echo off
rem ESEFA GED - installe la tache Windows qui lance le planificateur Laravel chaque minute.
rem Double-clic une seule fois. Option : chemin de php.exe en parametre.
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0planificateur-installer.ps1" %*
echo.
pause
