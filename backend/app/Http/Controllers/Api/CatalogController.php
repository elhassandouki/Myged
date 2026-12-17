<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Department;
use App\Models\Folder;
use App\Models\Tag;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class CatalogController extends Controller
{
    private const MODELS = [
        'categories' => Category::class,
        'folders' => Folder::class,
        'tags' => Tag::class,
        'departments' => Department::class,
    ];

    public function index(string $resource)
    {
        $model = $this->model($resource);
        // MYGED : la liste des départements est aussi lisible par qui peut les gérer
        if ($resource === 'departments') abort_unless(Gate::any(['users.manage', 'departments.manage']), 403);
        if ($resource === 'categories') Gate::authorize('categories.manage');
        if ($resource === 'tags') Gate::authorize('tags.manage');
        if ($resource === 'folders') Gate::authorize('folders.view');
        return $model::query()->when($resource === 'folders', fn ($q) => $q->withTrashed())
            // MYGED : seules les étiquettes par défaut se gèrent ici (les personnelles restent privées)
            ->when($resource === 'tags', fn ($q) => $q->whereNull('user_id'))
            ->orderBy('id')->paginate(100);
    }

    public function store(Request $request, string $resource)
    {
        $this->authorizeWrite($resource, 'create');
        $model = $this->model($resource);
        $data = $this->validated($request, $resource);
        if ($resource === 'folders') {
            $data['user_id'] = $request->user()->id;
            $data['department_id'] = $request->user()->department_id;
        }
        return response()->json($model::create($data), 201);
    }

    public function update(Request $request, int $id, string $resource)
    {
        $this->authorizeWrite($resource, 'update');
        $model = $this->model($resource);
        $record = $model::query()->when($resource === 'folders', fn ($q) => $q->withTrashed())->findOrFail($id);
        try {
            $record->update($this->validated($request, $resource, $id));
        } catch (\InvalidArgumentException $e) {
            // Folder::updating refuse de déplacer un dossier dans un de ses sous-dossiers
            throw \Illuminate\Validation\ValidationException::withMessages(['parent_id' => $e->getMessage()]);
        }
        return response()->json($record->fresh());
    }

    public function destroy(int $id, string $resource)
    {
        $this->authorizeWrite($resource, 'delete');
        $model = $this->model($resource);
        $record = $model::query()->when($resource === 'folders', fn ($q) => $q->withTrashed())->findOrFail($id);
        $record->delete();
        return response()->noContent();
    }

    public function restore(int $id, string $resource)
    {
        abort_unless($resource === 'folders', 404);
        $this->authorizeWrite($resource, 'restore');
        $record = Folder::onlyTrashed()->findOrFail($id);
        $record->restore();
        return response()->json($record);
    }

    private function model(string $resource): string
    {
        abort_unless(isset(self::MODELS[$resource]), 404);
        return self::MODELS[$resource];
    }

    private function authorizeWrite(string $resource, string $action): void
    {
        $this->model($resource);
        $ability = match ($resource) {
            'departments' => 'departments.manage',
            'categories' => 'categories.manage',
            'tags' => 'tags.manage',
            'folders' => match ($action) {
                'create' => 'folders.create',
                'update' => 'folders.update',
                'delete' => 'folders.delete',
                default => 'folders.update',
            },
        };
        Gate::authorize($ability);
    }

    private function validated(Request $request, string $resource, ?int $id = null): array
    {
        $rules = match ($resource) {
            'categories' => ['parent_id' => ['nullable', 'exists:categories,id', Rule::notIn(array_filter([$id]))], 'code' => ['required', 'string', 'max:30', Rule::unique('categories')->ignore($id)], 'name' => ['required', 'string', 'max:150'], 'description' => ['nullable', 'string'], 'retention_months' => ['nullable', 'integer', 'min:0']],
            'folders' => ['parent_id' => ['nullable', 'exists:folders,id'], 'name' => ['required', 'string', 'max:255'], 'description' => ['nullable', 'string']],
            'tags' => ['name' => ['required', 'string', 'max:50', Rule::unique('tags')->whereNull('user_id')->ignore($id)], 'color' => ['nullable', 'string', 'max:20']],
            'departments' => ['name' => ['required', 'string', 'max:150', Rule::unique('departments')->ignore($id)], 'code' => ['required', 'string', 'max:20', Rule::unique('departments')->ignore($id)], 'description' => ['nullable', 'string']],
        };
        return $request->validate($rules);
    }
}
