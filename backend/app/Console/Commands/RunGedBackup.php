<?php

namespace App\Console\Commands;

use App\Providers\GedBackupServiceProvider;
use App\Support\BackupState;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Throwable;

/**
 * Sauvegarde complète de la plateforme : base + fichiers, copie locale et
 * Google Drive (spatie backup:run), puis suppression des anciennes archives
 * (backup:clean) et contrôle de santé (backup:monitor).
 *
 *   php artisan myged:backup             sauvegarde immédiate (ligne de commande)
 *   php artisan myged:backup --pending   seulement si « Sauvegarder maintenant »
 *                                        a été demandé depuis la plateforme
 *                                        (lancé chaque minute par le planificateur)
 */
class RunGedBackup extends Command
{
    protected $signature = 'myged:backup
        {--pending : Ne lance la sauvegarde que si elle a été demandée depuis la plateforme}
        {--trigger=command : Origine de la sauvegarde (scheduled, manual, command)}';

    protected $description = 'Sauvegarde la base et les fichiers GED (local + Google Drive), puis nettoie les anciennes archives';

    public function handle(BackupState $state): int
    {
        $trigger = (string) $this->option('trigger');
        $userId = null;

        if ($this->option('pending')) {
            $request = $state->pendingRequest();
            if (! $request) {
                return self::SUCCESS;
            }
            $trigger = 'manual';
            $userId = $request['user_id'] ?? null;
        }

        if ($state->isRunning()) {
            $this->warn('Une sauvegarde est déjà en cours.');

            return self::SUCCESS;
        }

        $lock = Cache::lock('myged-backup-running', 3 * 3600);
        if (! $lock->get()) {
            $this->warn('Une sauvegarde est déjà en cours.');

            return self::SUCCESS;
        }

        try {
            $state->start($trigger, $userId);
            $this->info('Sauvegarde en cours…');

            $code = $this->call('backup:run');
            if ($code === self::SUCCESS) {
                $this->call('backup:clean');
            }
            $this->call('backup:monitor');

            $result = $state->finish($code === self::SUCCESS);
            $last = $result['last'];
            $this->line(match ($last['status']) {
                'success' => 'Sauvegarde terminée.',
                'partial' => 'Sauvegarde enregistrée en partie : '.implode(', ', $last['failed']).' en échec.',
                default => 'Sauvegarde échouée : '.($last['message'] ?? 'erreur inconnue'),
            });

            return $last['status'] === 'failed' ? self::FAILURE : self::SUCCESS;
        } catch (Throwable $exception) {
            $state->finish(false, GedBackupServiceProvider::cleanMessage($exception->getMessage()));
            report($exception);
            $this->error('Sauvegarde échouée : '.$exception->getMessage());

            return self::FAILURE;
        } finally {
            $lock->release();
        }
    }
}
