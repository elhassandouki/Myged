<?php

namespace App\Policies;

use App\Enums\AccessLevel;
use App\Enums\DocumentStatus;
use App\Models\Document;
use App\Models\User;

/**
 * Deux niveaux de contrôle :
 *  1. la permission Spatie (ce que le RÔLE autorise en général) ;
 *  2. le niveau d'accès sur CE document (propriétaire, confidentialité, partages).
 * L'administrateur passe avant tout grâce au Gate::before (AppServiceProvider).
 */
class DocumentPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->can('documents.view');
    }

    public function view(User $user, Document $document): bool
    {
        return $user->can('documents.view')
            && $document->accessLevelFor($user) !== null;
    }

    public function download(User $user, Document $document): bool
    {
        return $user->can('documents.download')
            && ($document->accessLevelFor($user)?->allows(AccessLevel::Download) ?? false);
    }

    public function create(User $user): bool
    {
        return $user->can('documents.create');
    }

    /** Modifier les métadonnées ou déposer une nouvelle version */
    public function update(User $user, Document $document): bool
    {
        return $user->can('documents.update')
            && $document->status !== DocumentStatus::Archived          // RG13 : archivé = lecture seule
            && ($document->accessLevelFor($user)?->allows(AccessLevel::Edit) ?? false);
    }

    /** Mettre à la corbeille */
    public function delete(User $user, Document $document): bool
    {
        return $user->can('documents.delete')
            && ($document->user_id === $user->id || $user->can('documents.view-all'));
    }

    public function restore(User $user, Document $document): bool
    {
        return $user->can('documents.restore')
            && ($document->user_id === $user->id || $user->can('documents.view-all'));
    }

    public function forceDelete(User $user, Document $document): bool
    {
        return $user->can('documents.force-delete');
    }

    public function share(User $user, Document $document): bool
    {
        return $user->can('documents.share')
            && ($document->user_id === $user->id || $user->can('documents.view-all'));
    }

    public function archive(User $user, Document $document): bool
    {
        return $user->can('documents.archive');
    }
}
