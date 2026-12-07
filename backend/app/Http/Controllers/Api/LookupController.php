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
            'tags' => Tag::orderBy('name')->get(['id', 'name', 'color']),
            'documents' => $user->can('documents.view')
                ? Document::query()->visibleTo($user)->orderBy('reference')
                    ->get(['documents.id', 'documents.reference', 'documents.title', 'documents.status', 'documents.user_id', 'documents.folder_id'])
                : [],
            'roles' => Role::orderBy('name')->get(['id', 'name']),
        ]);
    }
}
