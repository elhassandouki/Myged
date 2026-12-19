<?php

namespace App\Providers;

use App\Models\ActivityLog;
use App\Models\User;
use App\Notifications\BackupProblem;
use App\Support\BackupState;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\ServiceProvider;
use Spatie\Backup\BackupDestination\BackupDestination;
use Spatie\Backup\Events\BackupHasFailed;
use Spatie\Backup\Events\BackupWasSuccessful;
use Spatie\Backup\Events\CleanupHasFailed;
use Spatie\Backup\Events\UnhealthyBackupWasFound;
use Throwable;

/**
 * MYGED — sauvegardes (spatie/laravel-backup) :
 *   - déclare les disques « backups » (storage/app/backups) et « google » (Google Drive) ;
 *   - indique où trouver mysqldump (DB_DUMP_BINARY_PATH) ;
 *   - écrit chaque résultat dans le journal d'activité et prévient les
 *     administrateurs en cas de problème.
 */
class GedBackupServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->singleton(BackupState::class, fn () => new BackupState);

        config([
            'filesystems.disks.backups' => [
                'driver' => 'local',
                'root' => storage_path('app/backups'),
                'throw' => true,
                'report' => false,
            ],
        ]);

        $google = config('myged.backup.google', []);
        if (filled($google['client_id'] ?? null) && filled($google['client_secret'] ?? null) && filled($google['refresh_token'] ?? null)) {
            // Pilote fourni par jeffersongoncalves/flysystem-google-drive
            config([
                'filesystems.disks.google' => [
                    'driver' => 'google-drive',
                    'clientId' => $google['client_id'],
                    'clientSecret' => $google['client_secret'],
                    'refreshToken' => $google['refresh_token'],
                    'folder' => $google['folder'] ?: null,
                    'throw' => true,
                ],
            ]);
        }

        // Dossier de mysqldump (Windows : WAMP, XAMPP, Laragon…). Sous Windows, un
        // chemin avec « \ » mélangé au « / » ajouté par spatie (C:\xampp\mysql\bin/mysqldump)
        // provoque « Nom de répertoire non valide » : on n'utilise que des « / ».
        $dumpPath = config('myged.backup.dump_binary_path');
        $connection = config('database.default');
        if (filled($dumpPath) && $connection) {
            $dumpPath = str_replace('\\', '/', rtrim(trim((string) $dumpPath, " \"'"), '\\/')).'/';
            config(["database.connections.{$connection}.dump.dump_binary_path" => $dumpPath]);
        }
        // InnoDB : export cohérent sans bloquer les tables pendant la sauvegarde
        if (in_array(config("database.connections.{$connection}.driver"), ['mysql', 'mariadb'], true)) {
            config(["database.connections.{$connection}.dump.useSingleTransaction" => true]);
        }
    }

    public function boot(): void
    {
        Event::listen(BackupWasSuccessful::class, function (BackupWasSuccessful $event) {
            app(BackupState::class)->recordDestination($event->diskName, true);

            $newest = null;
            try {
                $newest = BackupDestination::create($event->diskName, $event->backupName)->newestBackup();
            } catch (Throwable) {
                // la taille n'est qu'une information
            }
            ActivityLog::record('backup.succeeded', null, self::diskLabel($event->diskName), array_filter([
                'disk' => $event->diskName,
                'path' => $newest?->path(),
                'size' => $newest ? (int) $newest->sizeInBytes() : null,
            ]));
        });

        Event::listen(BackupHasFailed::class, function (BackupHasFailed $event) {
            $message = self::cleanMessage($event->exception->getMessage());
            app(BackupState::class)->recordDestination($event->diskName, false, $message);
            // L'échec global « toutes les destinations » a déjà été noté disque par disque
            if ($event->diskName === null && str_contains($message, 'all destinations')) {
                return;
            }
            ActivityLog::record('backup.failed', null, mb_substr($message, 0, 250), array_filter(['disk' => $event->diskName]));
            self::notifyAdmins(new BackupProblem('failed', $event->diskName, $message));
        });

        Event::listen(UnhealthyBackupWasFound::class, function (UnhealthyBackupWasFound $event) {
            $messages = self::cleanMessage($event->failureMessages->pluck('message')->filter()->implode(' '));
            ActivityLog::record('backup.unhealthy', null, mb_substr($messages ?: self::diskLabel($event->diskName), 0, 250), ['disk' => $event->diskName]);
            // Pas de deuxième alerte pour une destination déjà signalée en échec pendant cette sauvegarde
            if (! self::failedDuringCurrentRun($event->diskName)) {
                self::notifyAdmins(new BackupProblem('unhealthy', $event->diskName, $messages));
            }
        });

        Event::listen(CleanupHasFailed::class, function (CleanupHasFailed $event) {
            $message = self::cleanMessage($event->exception->getMessage());
            ActivityLog::record('backup.cleanup_failed', null, mb_substr($message, 0, 250), array_filter(['disk' => $event->diskName]));
            if (! self::failedDuringCurrentRun($event->diskName)) {
                self::notifyAdmins(new BackupProblem('cleanup_failed', $event->diskName, $message));
            }
        });
    }

    public static function diskLabel(?string $disk): string
    {
        return match ($disk) {
            'backups' => 'Serveur (local)',
            'google' => 'Google Drive',
            null => 'Sauvegarde',
            default => $disk,
        };
    }

    /**
     * Message d'erreur lisible : première ligne, sans chemin de fichier ni pile
     * d'appels, suivie de l'erreur renvoyée par mysqldump quand il y en a une.
     */
    public static function cleanMessage(string $message): string
    {
        $detail = '';
        // Échec de mysqldump : la cause réelle est dans « Error Output »
        if (preg_match('/Error Output\R=+\R(.+)$/s', $message, $match) && trim($match[1]) !== '<no output>') {
            $detail = trim(preg_replace('/\s+/', ' ', $match[1]) ?? '');
        } elseif (preg_match('/Exitcode\R=+\R(.+?)\R/s', $message, $match)) {
            $detail = 'code '.trim($match[1]);
        }

        $first = preg_split('/\R/', trim($message))[0] ?? '';
        $first = preg_replace('/ in \S+\.php:\d+.*$/', '', $first) ?? $first;
        $first = preg_replace('/[A-Za-z\\\\]+Exception: /', '', $first) ?? $first;

        return mb_substr(trim($first.($detail !== '' ? ' — '.$detail : '')), 0, 500);
    }

    private static function failedDuringCurrentRun(?string $disk): bool
    {
        $running = app(BackupState::class)->read()['running'] ?? null;

        return $running && $disk !== null && in_array($disk, $running['failed'] ?? [], true);
    }

    private static function notifyAdmins(BackupProblem $notification): void
    {
        try {
            Notification::send(User::role('admin', 'web')->where('is_active', true)->get(), $notification);
        } catch (Throwable $exception) {
            report($exception);
        }
    }
}
