<?php

namespace App\Notifications;

use App\Models\AccessRequest;
use Illuminate\Notifications\Notification;

/**
 * Notification « base de données » liée à une demande d'accès :
 *  - created  : envoyée au propriétaire du document ;
 *  - approved / rejected : envoyée au demandeur.
 */
class AccessRequestUpdated extends Notification
{
    public function __construct(
        private readonly AccessRequest $accessRequest,
        private readonly string $event,
    ) {
    }

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        $request = $this->accessRequest->loadMissing(['document:id,reference,title', 'requester:id,name']);
        $document = $request->document
            ? $request->document->reference.' — '.$request->document->title
            : 'un document';

        $message = match ($this->event) {
            'created' => sprintf('%s demande un accès « %s » à %s.', $request->requester?->name ?? 'Un utilisateur', $request->requested_level->label(), $document),
            'approved' => sprintf('Votre demande d\'accès à %s a été acceptée.', $document),
            default => sprintf('Votre demande d\'accès à %s a été refusée.', $document),
        };

        return [
            'kind' => 'access_request',
            'event' => $this->event,
            'title' => match ($this->event) {
                'created' => 'Nouvelle demande d\'accès',
                'approved' => 'Demande acceptée',
                default => 'Demande refusée',
            },
            'message' => $message,
            'document_id' => $request->document_id,
            'access_request_id' => $request->id,
        ];
    }
}
