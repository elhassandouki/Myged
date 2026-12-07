<?php

namespace App\Notifications;

use App\Models\Share;
use Illuminate\Notifications\Notification;

/**
 * Notification « base de données » envoyée au destinataire d'un partage
 * (utilisateur, ou membres du département destinataire).
 * Stockée dans la table notifications (aucune file d'attente nécessaire).
 */
class DocumentShared extends Notification
{
    public function __construct(private readonly Share $share)
    {
    }

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        $share = $this->share->loadMissing(['document:id,reference,title', 'folder:id,name', 'sharer:id,name']);

        $target = $share->document
            ? $share->document->reference.' — '.$share->document->title
            : 'Dossier « '.$share->folder?->name.' »';

        return [
            'kind' => 'share',
            'title' => 'Nouveau partage',
            'message' => sprintf('%s a partagé %s avec vous (%s).', $share->sharer?->name ?? 'Un utilisateur', $target, $share->access_level->label()),
            'document_id' => $share->document_id,
            'folder_id' => $share->folder_id,
            'share_id' => $share->id,
            'access_level' => $share->access_level->value,
        ];
    }
}
