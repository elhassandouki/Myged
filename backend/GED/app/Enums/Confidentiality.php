<?php

namespace App\Enums;

enum Confidentiality: string
{
    case Public = 'public';             // tous les utilisateurs connectés
    case Internal = 'internal';         // membres du département du document
    case Confidential = 'confidential'; // propriétaire + partages explicites

    public function label(): string
    {
        return match ($this) {
            self::Public => 'Public',
            self::Internal => 'Interne',
            self::Confidential => 'Confidentiel',
        };
    }
}
