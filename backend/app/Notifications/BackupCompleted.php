<?php

namespace App\Notifications;

use App\Models\User;
use App\Providers\GedBackupServiceProvider;
use App\Support\EdocyraMail;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Carbon;

/**
 * MYGED — e-mail envoyé aux administrateurs à la fin de chaque sauvegarde
 * (automatique, « Sauvegarder maintenant » ou ligne de commande).
 *
 * @param  array  $run  résultat de BackupState::finish()['last']
 */
class BackupCompleted extends Notification
{
    public function __construct(public readonly array $run, public readonly ?int $sizeBytes = null) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $status = $this->run['status'] ?? 'failed';
        $started = isset($this->run['started_at']) ? Carbon::parse($this->run['started_at'])->setTimezone(config('app.timezone')) : null;
        $finished = isset($this->run['finished_at']) ? Carbon::parse($this->run['finished_at'])->setTimezone(config('app.timezone')) : null;
        $labels = fn (array $disks) => implode(', ', array_map(GedBackupServiceProvider::diskLabel(...), $disks));

        [$title, $tone, $badge, $intro] = match ($status) {
            'success' => ['sauvegarde réussie', 'success', 'Réussie',
                'La sauvegarde de la plateforme s\'est terminée correctement. L\'archive contient la base de données et tous les documents, rangés par dossier.'],
            'partial' => ['sauvegarde enregistrée en partie', 'warning', 'Enregistrée en partie',
                'La sauvegarde est enregistrée, mais pas sur toutes les destinations. Vérifiez la destination en échec sur la page Sauvegardes.'],
            default => ['échec de la sauvegarde', 'error', 'Échouée',
                'La sauvegarde n\'a pas pu être enregistrée. Le message d\'erreur ci-dessous indique la cause ; la page Sauvegardes donne plus de détails.'],
        };

        $details = [['Statut', $badge], ['Déclenchée par', $this->trigger()]];
        if ($started) {
            $details[] = ['Début', $started->format('d/m/Y à H:i')];
        }
        if ($started && $finished) {
            $seconds = max(0, $started->diffInSeconds($finished));
            $details[] = ['Durée', $seconds < 60 ? $seconds.' s' : intdiv((int) $seconds, 60).' min '.((int) $seconds % 60).' s'];
        }
        if (! empty($this->run['succeeded'])) {
            $details[] = ['Enregistrée sur', $labels($this->run['succeeded'])];
        }
        if (! empty($this->run['failed'])) {
            $details[] = ['En échec sur', $labels($this->run['failed'])];
        }
        if ($this->sizeBytes) {
            $details[] = ['Taille de l\'archive', self::size($this->sizeBytes)];
        }
        if (! empty($this->run['message'])) {
            $details[] = ['Erreur', mb_substr((string) $this->run['message'], 0, 300)];
        }

        return EdocyraMail::make(
            'E-docyra — '.$title.($started ? ' ('.$started->format('d/m/Y H:i').')' : ''),
            $title,
            [
                'preheader' => $intro,
                'badge' => ['label' => $badge, 'tone' => $tone],
                'greeting' => $notifiable instanceof User ? 'Bonjour '.$notifiable->name.',' : 'Bonjour,',
                'lines' => [$intro],
                'details' => $details,
                'action' => ['label' => 'Ouvrir la page Sauvegardes', 'url' => rtrim((string) config('myged.frontend_url'), '/').'/backups'],
                'outro' => ['Vous recevez ce message parce que vous êtes administrateur de la plateforme E-docyra.'],
            ],
        );
    }

    private function trigger(): string
    {
        return match ($this->run['trigger'] ?? null) {
            'scheduled' => 'Sauvegarde automatique quotidienne',
            'manual' => '« Sauvegarder maintenant »'.(($name = User::find($this->run['user_id'] ?? 0)?->name) ? ' ('.$name.')' : ''),
            default => 'Ligne de commande',
        };
    }

    public static function size(int $bytes): string
    {
        $units = ['o', 'Ko', 'Mo', 'Go'];
        $i = 0;
        $value = (float) $bytes;
        while ($value >= 1024 && $i < count($units) - 1) {
            $value /= 1024;
            $i++;
        }

        return str_replace('.', ',', (string) round($value, $i === 0 ? 0 : 1)).' '.$units[$i];
    }
}
