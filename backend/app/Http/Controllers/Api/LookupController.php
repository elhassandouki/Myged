<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Department;
use App\Models\Document;
use App\Models\Folder;
use App\Models\Tag;
use App\Models\User;
use Illuminate\Http\Request;
use Spatie\Permission\Models\Role;

/**
 * Listes de référence (id + libellé) pour alimenter les listes déroulantes du front.
 * Lecture seule, accessible à tout utilisateur connecté : un employé doit pouvoir
 * choisir une catégorie ou un tag sans avoir la permission de les gérer.
 */
class LookupController extends Controller
{
    /** GET /api/lookups */
    public function index(Request $request)
    {
        $user = $request->user();

        return response()->json([
            'departments' => Department::orderBy('name')->get(['id', 'name', 'code']),
            'users' => User::orderBy('name')->get(['id', 'name', 'email', 'department_id', 'is_active']),
            'categories' => Category::orderBy('code')->get(['id', 'parent_id', 'code', 'name', 'retention_months']),
            'folders' => Folder::orderBy('path')->get(['id', 'parent_id', 'name', 'path', 'department_id']),
            // Étiquettes par défaut + étiquettes personnelles de l'utilisateur
            'tags' => Tag::query()->visibleTo($user)->orderBy('name')->get(['id', 'name', 'color', 'user_id']),
            'documents' => $user->can('documents.view')
                ? Document::query()->visibleTo($user)->orderBy('reference')
                    ->get(['documents.id', 'documents.reference', 'documents.title', 'documents.status', 'documents.user_id', 'documents.folder_id'])
                : [],
            'roles' => Role::orderBy('name')->get(['id', 'name']),
            // Taille réellement acceptée (limite de l'application ET de PHP) : le front
            // prévient avant l'envoi au lieu d'afficher « failed to upload ».
            'upload' => [
                'max_bytes' => self::uploadMaxBytes(),
                'allowed_extensions' => explode(',', config('myged.allowed_mimes')),
            ],
        ]);
    }

    /** Plus petite des limites : application, upload_max_filesize, post_max_size. */
    public static function uploadMaxBytes(): int
    {
        $limits = array_filter([
            (int) config('myged.max_upload_kb') * 1024,
            self::iniBytes((string) ini_get('upload_max_filesize')),
            self::iniBytes((string) ini_get('post_max_size')),
        ], fn (int $value) => $value > 0);

        return $limits ? min($limits) : (int) config('myged.max_upload_kb') * 1024;
    }

    public static function humanSize(int $bytes): string
    {
        return $bytes >= 1048576
            ? rtrim(rtrim(number_format($bytes / 1048576, 1, ',', ''), '0'), ',').' Mo'
            : max(1, (int) round($bytes / 1024)).' Ko';
    }

    private static function iniBytes(string $value): int
    {
        $value = trim($value);
        if ($value === '' || $value === '-1') {
            return 0;
        }
        $number = (float) $value;

        return (int) match (strtolower(substr($value, -1))) {
            'g' => $number * 1024 ** 3,
            'm' => $number * 1024 ** 2,
            'k' => $number * 1024,
            default => $number,
        };
    }
}
