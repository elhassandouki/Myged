<?php

namespace App\Notifications;

use App\Providers\GedBackupServiceProvider;
use Illuminate\Notifications\Notification;

/**
 * Notification « base de données » envoyée aux administrateurs quand une
 * sauvegarde échoue, devient trop ancienne ou que le nettoyage échoue.
 */
class BackupProblem extends Notification
{
    public function __construct(
        private readonly string $event,
        private readonly ?string $disk,
        private readonly ?string $detail = null,
    ) {
    }

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        $where = $this->disk ? ' ('.GedBackupServiceProvider::diskLabel($this->disk).')' : '';

        return [
            'kind' => 'backup',
            'event' => $this->event,
            'disk' => $this->disk,
            'title' => match ($this->event) {
                'unhealthy' => 'Sauvegarde à vérifier',
                'cleanup_failed' => 'Nettoyage des sauvegardes échoué',
                default => 'Sauvegarde échouée',
            },
            'message' => match ($this->event) {
                'unhealthy' => 'La dernière sauvegarde est trop ancienne ou trop volumineuse'.$where.'.',
                'cleanup_failed' => 'Les anciennes archives n\'ont pas pu être supprimées'.$where.'.',
                default => 'La sauvegarde n\'a pas pu être enregistrée'.$where.'.',
            }.($this->detail ? ' '.mb_substr($this->detail, 0, 200) : ''),
        ];
    }
}
