<?php

namespace App\Support;

use App\Models\Category;
use App\Models\Document;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/**
 * Tri et filtres communs aux listes « Versions des documents » et « Commentaires » :
 *   sort        recent (défaut) | oldest | az | za (ordre alphabétique du titre du document)
 *   period      today | week | month | year | custom (date de création de la ligne ;
 *               custom = date_from et/ou date_to au format AAAA-MM-JJ, jours inclus)
 *   file_type   pdf | word | excel | powerpoint | image | text (format du fichier)
 *   category_id catégorie du document (sous-catégories comprises)
 *   user_id     auteur de la ligne (déposant de la version, auteur du commentaire)
 */
class ListFilters
{
    /** Extensions de fichier par type affiché dans le filtre. */
    public const FILE_TYPES = [
        'pdf' => ['pdf'],
        'word' => ['doc', 'docx', 'odt', 'rtf'],
        'excel' => ['xls', 'xlsx', 'ods', 'csv'],
        'powerpoint' => ['ppt', 'pptx', 'odp'],
        'image' => ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'tif', 'tiff'],
        'text' => ['txt'],
    ];

    /**
     * @param  string  $table  table de la liste (document_versions ou comments)
     * @param  \Closure(Builder, list<string>): void  $byExtensions  applique le filtre de format
     */
    public static function apply(Builder $query, Request $request, string $table, \Closure $byExtensions): Builder
    {
        $createdAt = $table.'.created_at';

        if ($request->filled('user_id')) {
            $query->where($table.'.user_id', $request->integer('user_id'));
        }

        if ($request->filled('category_id')) {
            $query->whereIn($table.'.document_id', Document::query()
                ->whereIn('category_id', self::categoryWithChildren($request->integer('category_id')))
                ->select('id'));
        }

        $extensions = self::extensions($request);
        if ($extensions) {
            $byExtensions($query, $extensions);
        }

        self::applyPeriod($query, $request, $createdAt);

        $title = Document::withTrashed()->select('title')->whereColumn('documents.id', $table.'.document_id')->limit(1);

        return match ((string) $request->query('sort')) {
            'oldest' => $query->orderBy($createdAt)->orderBy($table.'.id'),
            'az' => $query->orderBy($title)->orderByDesc($createdAt),
            'za' => $query->orderByDesc($title)->orderByDesc($createdAt),
            default => $query->orderByDesc($createdAt)->orderByDesc($table.'.id'),
        };
    }

    /** Extensions correspondant au paramètre file_type (null = pas de filtre). */
    public static function extensions(Request $request): ?array
    {
        return self::FILE_TYPES[(string) $request->query('file_type')] ?? null;
    }

    /** Filtre de période sur une colonne de date (period, date_from, date_to). */
    public static function applyPeriod(Builder $query, Request $request, string $column): Builder
    {
        $period = (string) $request->query('period');

        if ($period === 'custom') {
            $from = self::date($request->query('date_from'));
            $to = self::date($request->query('date_to'));
            if ($from && $to && $from->gt($to)) {
                [$from, $to] = [$to, $from];
            }
            if ($from) {
                $query->where($column, '>=', $from->startOfDay());
            }
            if ($to) {
                $query->where($column, '<=', $to->endOfDay());
            }

            return $query;
        }

        $since = match ($period) {
            'today' => now()->startOfDay(),
            'week' => now()->subDays(7),
            'month' => now()->subDays(30),
            'year' => now()->subYear(),
            default => null,
        };

        return $since ? $query->where($column, '>=', $since) : $query;
    }

    private static function date(mixed $value): ?Carbon
    {
        if (! is_string($value) || ! preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
            return null;
        }
        try {
            return Carbon::createFromFormat('Y-m-d', $value);
        } catch (\Throwable) {
            return null;
        }
    }

    /** Identifiant de la catégorie et de toutes ses sous-catégories. */
    public static function categoryWithChildren(int $id): array
    {
        $all = Category::query()->get(['id', 'parent_id']);
        $ids = [$id];
        do {
            $added = $all->whereIn('parent_id', $ids)->whereNotIn('id', $ids)->pluck('id')->all();
            $ids = array_merge($ids, $added);
        } while ($added);

        return $ids;
    }
}
