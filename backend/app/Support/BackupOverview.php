<?php

namespace App\Support;

use App\Models\ActivityLog;
use App\Models\User;
use App\Providers\GedBackupServiceProvider;
use Illuminate\Support\Carbon;
use Spatie\Backup\BackupDestination\Backup;
use Spatie\Backup\BackupDestination\BackupDestination;
use Throwable;

/**
 * Données de la page « Sauvegardes » : état de chaque destination, archives
 * disponibles, demande en cours et historique (journal d'activité).
 */
class BackupOverview
{
    /** Une archive plus ancienne que cela est signalée « trop ancienne » (sauvegarde quotidienne + marge) */
    private const MAX_AGE_HOURS = 26;

    public function __construct(private readonly BackupState $state) {}

    public static function backupName(): string
    {
        return (string) config('backup.backup.name');
    }

    /** @return list<string> */
    public static function destinationDisks(): array
    {
        return array_values(config('backup.backup.destination.disks', []));
    }

    public static function googleConfigured(): bool
    {
        $google = config('myged.backup.google', []);

        return filled($google['client_id'] ?? null) && filled($google['client_secret'] ?? null) && filled($google['refresh_token'] ?? null);
    }

    /** Trouve une archive d'une destination par son chemin exact (téléchargement). */
    public function findBackup(string $disk, string $path): ?Backup
    {
        if (! in_array($disk, self::destinationDisks(), true)) {
            return null;
        }
        $destination = BackupDestination::create($disk, self::backupName());
        if (! $destination->isReachable()) {
            return null;
        }

        return $destination->backups()->first(fn (Backup $backup) => $backup->path() === $path);
    }

    public function toArray(): array
    {
        $maxBytes = (int) config('backup.cleanup.default_strategy.delete_oldest_backups_when_using_more_megabytes_than', 5000) * 1024 * 1024;
        $destinations = [];

        foreach (self::destinationDisks() as $disk) {
            $destinations[] = $this->destination($disk, $maxBytes);
        }
        if (! self::googleConfigured()) {
            $destinations[] = [
                'disk' => 'google',
                'label' => GedBackupServiceProvider::diskLabel('google'),
                'status' => 'not_configured',
                'error' => null,
                'count' => 0,
                'newest' => null,
                'used_bytes' => 0,
                'backups' => [],
            ];
        }

        $state = $this->state->read();
        $requested = $state['requested'] ?? null;
        $running = $this->state->isRunning() ? ($state['running'] ?? null) : null;
        $users = User::query()
            ->whereIn('id', array_filter([$requested['user_id'] ?? null, $running['user_id'] ?? null, $state['last']['user_id'] ?? null]))
            ->pluck('name', 'id');

        return [
            'settings' => [
                'time' => config('myged.backup.time'),
                'contents' => [
                    'databases' => array_values(config('backup.backup.source.databases', [])),
                    'files' => ['private', 'public'],
                ],
                'encrypted' => filled(config('backup.backup.password')),
                'retention' => [
                    'all_days' => (int) config('backup.cleanup.default_strategy.keep_all_backups_for_days'),
                    'daily_days' => (int) config('backup.cleanup.default_strategy.keep_daily_backups_for_days'),
                    'weekly_weeks' => (int) config('backup.cleanup.default_strategy.keep_weekly_backups_for_weeks'),
                    'monthly_months' => (int) config('backup.cleanup.default_strategy.keep_monthly_backups_for_months'),
                    'yearly_years' => (int) config('backup.cleanup.default_strategy.keep_yearly_backups_for_years'),
                ],
                'max_storage_bytes' => $maxBytes,
                'google_configured' => self::googleConfigured(),
                'google_folder' => config('myged.backup.google.folder') ?: null,
                'backup_name' => self::backupName(),
            ],
            'destinations' => $destinations,
            'requested' => $requested ? [
                'at' => $requested['at'],
                'user' => $users[$requested['user_id']] ?? null,
                // Le planificateur aurait dû la démarrer : il ne tourne probablement pas
                'scheduler_late' => Carbon::parse($requested['at'])->lt(now()->subMinutes(2)),
            ] : null,
            'running' => $running ? [
                'started_at' => $running['started_at'],
                'trigger' => $running['trigger'],
                'user' => $users[$running['user_id'] ?? 0] ?? null,
            ] : null,
            'last' => isset($state['last']) ? [
                ...$state['last'],
                'user' => $users[$state['last']['user_id'] ?? 0] ?? null,
                'failed_labels' => array_map([GedBackupServiceProvider::class, 'diskLabel'], $state['last']['failed'] ?? []),
            ] : null,
            'history' => ActivityLog::query()
                ->with('user:id,name')
                ->where('action', 'like', 'backup.%')
                ->latest('created_at')
                ->latest('id')
                ->limit(30)
                ->get(['id', 'user_id', 'action', 'description', 'properties', 'created_at']),
        ];
    }

    private function destination(string $disk, int $maxBytes): array
    {
        $result = [
            'disk' => $disk,
            'label' => GedBackupServiceProvider::diskLabel($disk),
            'status' => 'ok',
            'error' => null,
            'count' => 0,
            'newest' => null,
            'used_bytes' => 0,
            'backups' => [],
        ];

        try {
            $destination = BackupDestination::create($disk, self::backupName());
            if (! $destination->isReachable()) {
                $result['status'] = 'unreachable';
                $result['error'] = $destination->connectionError()?->getMessage();

                return $result;
            }

            $backups = $destination->backups();
            $result['count'] = $backups->count();
            $result['used_bytes'] = (int) $backups->sum(fn (Backup $backup) => $backup->sizeInBytes());
            $result['backups'] = $backups->take(50)->map(fn (Backup $backup) => [
                'path' => $backup->path(),
                'name' => basename($backup->path()),
                'date' => $backup->date()->toIso8601String(),
                'size' => (int) $backup->sizeInBytes(),
            ])->values()->all();

            $newest = $backups->first();
            $result['newest'] = $newest ? ['date' => $newest->date()->toIso8601String(), 'size' => (int) $newest->sizeInBytes()] : null;
            $result['status'] = match (true) {
                ! $newest => 'empty',
                $newest->date()->lt(now()->subHours(self::MAX_AGE_HOURS)) => 'too_old',
                $result['used_bytes'] > $maxBytes => 'too_big',
                default => 'ok',
            };
        } catch (Throwable $exception) {
            $result['status'] = 'unreachable';
            $result['error'] = $exception->getMessage();
        }

        return $result;
    }
}
