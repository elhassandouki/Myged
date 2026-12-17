<?php

namespace App\Notifications;

use App\Models\Comment;
use Illuminate\Notifications\Notification;

/** Prévient l'auteur d'un commentaire qu'on lui a répondu (notification en base). */
class CommentReplied extends Notification
{
    public function __construct(private readonly Comment $reply)
    {
    }

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        $reply = $this->reply->loadMissing(['author:id,name', 'document:id,reference,title']);

        return [
            'kind' => 'comment_reply',
            'title' => 'Nouvelle réponse',
            'message' => sprintf(
                '%s a répondu à votre commentaire sur %s — %s.',
                $reply->author?->name ?? 'Un utilisateur',
                $reply->document?->reference,
                $reply->document?->title
            ),
            'document_id' => $reply->document_id,
            'comment_id' => $reply->id,
        ];
    }
}
