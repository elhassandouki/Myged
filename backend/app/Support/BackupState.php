<?php

namespace App\Support;

use Illuminate\Support\Carbon;

/**
 * État des sauvegardes partagé entre la plateforme et le planificateur :
 *   - demande « Sauvegarder maintenant » faite depuis la page Sauvegardes ;
 *   - sauvegarde en cours (date de début, origine) ;
 *   - résultat de la dernière exécution.
 *
 * Stocké dans storage/app/myged-backup/state.json (aucune table ajoutée).
 */
class BackupState
{
    /** Au-delà, une sauvegarde « en cours » est considérée comme interrompue */
    private const STALE_AFTER_MINUTES = 180;

    private string $path;

    public function __construct(?string $path = null)
    {
        $this->path = $path ?? storage_path('app/myged-backup/state.json');
    }

    /** @return array<string, mixed> */
    public function read(): array
    {
        if (! is_file($this->path)) {
            return [];
        }
        $data = json_decode((string) file_get_contents($this->path), true);

        return is_array($data) ? $data : [];
    }

    /** @param  array<string, mixed>  $data */
    private function write(array $data): void
    {
        if (! is_dir(dirname($this->path))) {
            mkdir(dirname($this->path), 0775, true);
        }
        file_put_contents($this->path, json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
    }

    /** @param  callable(array<string, mixed>): array<string, mixed>  $change */
    private function update(callable $change): array
    {
        $data = $change($this->read());
        $this->write($data);

        return $data;
    }

    public function isRunning(): bool
    {
        $running = $this->read()['running'] ?? null;
        if (! $running) {
            return false;
        }

        return Carbon::parse($running['started_at'])->gt(now()->subMinutes(self::STALE_AFTER_MINUTES));
    }

    /** Demande faite depuis la plateforme, exécutée par le planificateur dans la minute. */
    public function request(int $userId): array
    {
        return $this->update(function (array $data) use ($userId) {
            $data['requested'] ??= ['at' => now()->toIso8601String(), 'user_id' => $userId];

            return $data;
        });
    }

    /** @return array{at: string, user_id: int}|null */
    public function pendingRequest(): ?array
    {
        return $this->read()['requested'] ?? null;
    }

    public function start(string $trigger, ?int $userId = null): void
    {
        $this->update(function (array $data) use ($trigger, $userId) {
            unset($data['requested']);
            $data['running'] = [
                'started_at' => now()->toIso8601String(),
                'trigger' => $trigger,
                'user_id' => $userId,
                'succeeded' => [],
                'failed' => [],
                'errors' => [],
            ];

            return $data;
        });
    }

    /** Résultat d'une destination pendant l'exécution en cours (événements spatie). */
    public function recordDestination(?string $disk, bool $success, ?string $error = null): void
    {
        $this->update(function (array $data) use ($disk, $success, $error) {
            if (! isset($data['running'])) {
                return $data;
            }
            if ($disk !== null) {
                $data['running'][$success ? 'succeeded' : 'failed'][] = $disk;
            }
            if ($error) {
                $data['running']['errors'][] = mb_substr($error, 0, 500);
            }

            return $data;
        });
    }

    public function finish(bool $commandSucceeded, ?string $error = null): array
    {
        return $this->update(function (array $data) use ($commandSucceeded, $error) {
            $running = $data['running'] ?? ['started_at' => now()->toIso8601String(), 'trigger' => 'manual', 'succeeded' => [], 'failed' => [], 'errors' => []];
            $errors = array_values(array_unique(array_filter([...$running['errors'], $error])));
            $succeeded = array_values(array_unique($running['succeeded']));
            $failed = array_values(array_unique($running['failed']));

            $status = match (true) {
                ! $commandSucceeded || $succeeded === [] => 'failed',
                $failed !== [] => 'partial',
                default => 'success',
            };

            $data['last'] = [
                'status' => $status,
                'trigger' => $running['trigger'],
                'user_id' => $running['user_id'] ?? null,
                'started_at' => $running['started_at'],
                'finished_at' => now()->toIso8601String(),
                'succeeded' => $succeeded,
                'failed' => $failed,
                'message' => $status === 'success' ? null : ($errors[0] ?? null),
            ];
            unset($data['running']);

            return $data;
        });
    }
}
