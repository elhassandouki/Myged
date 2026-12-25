<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Notifications\BackupCompleted;
use App\Providers\GedBackupServiceProvider;
use App\Support\BackupState;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Notification;
use Spatie\Backup\BackupDestination\BackupDestination;
use Throwable;

/**
 * Sauvegarde complète de la plateforme : base + fichiers, copie locale et
 * Google Drive (spatie backup:run), puis suppression des anciennes archives
 * (backup:clean) et contrôle de santé (backup:monitor). À la fin, les administrateurs
 * reçoivent un e-mail avec le résultat (MYGED_BACKUP_MAIL=false pour le désactiver).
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
            $this->mailAdmins($last);
            $this->line(match ($last['status']) {
                'success' => 'Sauvegarde terminée.',
                'partial' => 'Sauvegarde enregistrée en partie : '.implode(', ', $last['failed']).' en échec.',
                default => 'Sauvegarde échouée : '.($last['message'] ?? 'erreur inconnue'),
            });

            return $last['status'] === 'failed' ? self::FAILURE : self::SUCCESS;
        } catch (Throwable $exception) {
            $result = $state->finish(false, GedBackupServiceProvider::cleanMessage($exception->getMessage()));
            $this->mailAdmins($result['last']);
            report($exception);
            $this->error('Sauvegarde échouée : '.$exception->getMessage());

            return self::FAILURE;
        } finally {
            $lock->release();
        }
    }

    private static function undeliverable(string $email): bool
    {
        return (bool) preg_match('/\.(test|example|invalid|localhost|local)$/i', trim($email));
    }

    /**
     * E-mail de compte rendu aux administrateurs actifs (et aux adresses de MYGED_BACKUP_MAIL_TO) ;
     * un échec d'envoi n'arrête rien.
     */
    private function mailAdmins(array $run): void
    {
        if (! config('myged.backup.mail', true)) {
            return;
        }

        try {
            // Les adresses des domaines réservés (.test, .example…) ne peuvent recevoir aucun e-mail
            $admins = User::role('admin', 'web')->where('is_active', true)->whereNotNull('email')->get()
                ->reject(fn (User $user) => self::undeliverable($user->email));
            $extra = collect(config('myged.backup.mail_to', []))
                ->filter(fn ($address) => filter_var($address, FILTER_VALIDATE_EMAIL) && ! self::undeliverable($address))
                ->reject(fn ($address) => $admins->contains(fn (User $user) => strcasecmp($user->email, $address) === 0))
                ->unique()->values();
            if ($admins->isEmpty() && $extra->isEmpty()) {
                return;
            }

            $size = null;
            if (($run['status'] ?? 'failed') !== 'failed') {
                try {
                    $disk = $run['succeeded'][0] ?? 'backups';
                    $size = (int) BackupDestination::create($disk, (string) config('backup.backup.name'))
                        ->newestBackup()?->sizeInBytes() ?: null;
                } catch (Throwable) {
                    // la taille n'est qu'une information
                }
            }

            $notification = new BackupCompleted($run, $size);
            Notification::send($admins, $notification);
            foreach ($extra as $address) {
                Notification::route('mail', $address)->notify($notification);
            }
        } catch (Throwable $exception) {
            report($exception);
            $this->warn('E-mail aux administrateurs non envoyé : '.$exception->getMessage());
        }
    }
}
