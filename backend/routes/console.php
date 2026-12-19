<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

/*
 * MYGED — sauvegardes (docs/SAUVEGARDE.md). Le planificateur doit tourner :
 *   Windows : tâche planifiée « php artisan schedule:run » chaque minute
 *   Linux   : * * * * * cd /chemin/backend && php artisan schedule:run
 *   Développement : php artisan schedule:work
 */
Schedule::command('myged:backup --trigger=scheduled')
    ->dailyAt(config('myged.backup.time', '22:00'))
    ->withoutOverlapping(180)
    ->runInBackground()
    ->description('Sauvegarde quotidienne (base + fichiers, local + Google Drive)');

// « Sauvegarder maintenant » depuis la plateforme : démarre dans la minute
Schedule::command('myged:backup --pending')
    ->everyMinute()
    ->withoutOverlapping(180)
    ->runInBackground()
    ->description('Sauvegarde demandée depuis la plateforme');

// Contrôle du matin : prévient les administrateurs si la sauvegarde de la nuit manque
Schedule::command('backup:monitor')
    ->dailyAt('08:00')
    ->description('Contrôle de santé des sauvegardes');
