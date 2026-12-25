# E-docyra - installe la tâche Windows « E-docyra - planificateur ».
# Elle lance « php artisan schedule:run » chaque minute, sans fenêtre, même après
# un redémarrage (session ouverte) et sur batterie : sauvegarde de 22 h et
# tâches planifiées de la plateforme. Lancement : double-clic sur
# planificateur-installer.bat (ou : planificateur-installer.bat C:\chemin\php.exe).
param([string]$Php = '')

$ErrorActionPreference = 'Stop'
$TaskName = 'E-docyra - planificateur'
$OldTaskName = 'ESEFA GED - planificateur' # ancien nom, retiré s'il existe
$Backend = Split-Path -Parent $PSScriptRoot
$Artisan = Join-Path $Backend 'artisan'

Write-Host ''
Write-Host '=== E-docyra : installation du planificateur ===' -ForegroundColor Cyan

if (-not (Test-Path $Artisan)) {
    Write-Host "Fichier artisan introuvable : $Artisan" -ForegroundColor Red
    exit 1
}

# 1. php.exe : paramètre, puis PATH, puis emplacements courants
if (-not $Php) {
    $command = Get-Command php -ErrorAction SilentlyContinue
    if ($command) { $Php = $command.Source }
}
if (-not $Php) {
    foreach ($candidate in 'C:\xampp\php\php.exe', 'C:\laragon\bin\php\php.exe', 'C:\wamp64\bin\php\php.exe') {
        if (Test-Path $candidate) { $Php = $candidate; break }
    }
}
if (-not $Php -or -not (Test-Path $Php)) {
    Write-Host 'php.exe introuvable.' -ForegroundColor Red
    Write-Host 'Relancez en indiquant son chemin, par exemple :'
    Write-Host '  planificateur-installer.bat C:\xampp\php\php.exe'
    exit 1
}
Write-Host "PHP      : $Php"
Write-Host "Projet   : $Backend"

# 2. Lanceur invisible (évite une fenêtre noire chaque minute)
$Folder = Join-Path $Backend 'storage\app\myged-backup'
New-Item -ItemType Directory -Force -Path $Folder | Out-Null
$Vbs = Join-Path $Folder 'planificateur.vbs'
$lines = @(
    "' Genere par scripts\planificateur-installer.ps1 : planificateur Laravel sans fenetre",
    'Set shell = CreateObject("WScript.Shell")',
    ('shell.CurrentDirectory = "' + $Backend + '"'),
    ('shell.Run """' + $Php + '"" ""' + $Artisan + '"" schedule:run", 0, False')
)
Set-Content -Path $Vbs -Value $lines -Encoding Default

# 3. Tâche planifiée : chaque minute, pour l'utilisateur connecté
$action = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument ('"' + $Vbs + '"') -WorkingDirectory $Backend
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).Date -RepetitionInterval (New-TimeSpan -Minutes 1) -RepetitionDuration (New-TimeSpan -Days 3650)
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 10)
$principal = New-ScheduledTaskPrincipal -UserId ("$env:USERDOMAIN\$env:USERNAME") -LogonType Interactive -RunLevel Limited

if (Get-ScheduledTask -TaskName $OldTaskName -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $OldTaskName -Confirm:$false
}
Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal `
    -Description 'E-docyra : php artisan schedule:run chaque minute (sauvegardes, tâches planifiées).' -Force | Out-Null
Start-ScheduledTask -TaskName $TaskName

Write-Host ''
Write-Host "Tâche « $TaskName » installée : elle tourne chaque minute." -ForegroundColor Green
Write-Host 'Vérification : Planificateur de tâches Windows, ou : schtasks /Query /TN "E-docyra - planificateur"'
Write-Host 'Pour la retirer : double-clic sur scripts\planificateur-desinstaller.bat'
