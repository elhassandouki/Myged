<?php

namespace App\Enums;

/**
 * Niveau d'accès sur un document : chaque niveau inclut les précédents.
 * view < download < edit
 */
enum AccessLevel: string
{
    case View = 'view';
    case Download = 'download';
    case Edit = 'edit';

    public function rank(): int
    {
        return match ($this) {
            self::View => 1,
            self::Download => 2,
            self::Edit => 3,
        };
    }

    public function allows(self $required): bool
    {
        return $this->rank() >= $required->rank();
    }

    public function label(): string
    {
        return match ($this) {
            self::View => 'Lecture',
            self::Download => 'Téléchargement',
            self::Edit => 'Modification',
        };
    }
}
