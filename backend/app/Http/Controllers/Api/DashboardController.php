<?php

namespace App\Http\Controllers\Api;

use App\Enums\AccessRequestStatus;
use App\Http\Controllers\Controller;
use App\Models\AccessRequest;
use App\Models\ActivityLog;
use App\Models\Document;
use App\Models\DocumentVersion;
use App\Models\Folder;
use App\Models\Share;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Indicateurs du tableau de bord. Toutes les statistiques de documents
 * respectent les droits de l'utilisateur (scope Document::visibleTo).
 *
 * GET /api/dashboard?period=day|week|month|year (semaine par défaut)
 *   day   : aujourd'hui, comparé à hier            (24 heures)
 *   week  : cette semaine, comparée à la précédente (lundi → dimanche)
 *   month : ce mois-ci, comparé au mois dernier     (jours du mois)
 *   year  : cette année, comparée à l'année dernière (12 mois)
 *
 * Les évolutions des indicateurs comparent la période en cours à la même durée
 * écoulée dans la période de comparaison (ex. lundi → samedi 15 h des deux semaines).
 * Les regroupements par heure / jour / mois sont faits en PHP : indépendants du SGBD.
 */
class DashboardController extends Controller
{
    private const PERIODS = ['day', 'week', 'month', 'year'];

    private const VIEW_ACTIONS = ['document.viewed', 'document.previewed'];

    private const DOWNLOAD_ACTION = 'document.downloaded';

    /** GET /api/dashboard */
    public function index(Request $request)
    {
        $user = $request->user();
        $canViewDocuments = $user->can('documents.view');
        $visible = fn () => Document::query()->visibleTo($user);
        $period = $this->period((string) $request->query('period', 'week'));

        $byStatus = $canViewDocuments
            ? $visible()->toBase()->selectRaw('documents.status as status, count(*) as total')->groupBy('documents.status')->pluck('total', 'status')
            : collect();
        $byConfidentiality = $canViewDocuments
            ? $visible()->toBase()->selectRaw('documents.confidentiality as confidentiality, count(*) as total')->groupBy('documents.confidentiality')->pluck('total', 'confidentiality')
            : collect();

        // Dépôts des 12 derniers mois (conservé pour compatibilité)
        $months = [];
        foreach (range(11, 0) as $i) {
            $months[now()->startOfMonth()->subMonths($i)->format('Y-m')] = 0;
        }
        if ($canViewDocuments) {
            $dates = $visible()->where('documents.created_at', '>=', now()->startOfMonth()->subMonths(11))
                ->pluck('documents.created_at');
            foreach ($dates as $date) {
                $key = $date->format('Y-m');
                if (array_key_exists($key, $months)) {
                    $months[$key]++;
                }
            }
        }

        $pendingScope = fn () => AccessRequest::query()
            ->when(! $user->can('documents.view-all'), fn ($q) => $q->whereHas('document', fn ($d) => $d->where('user_id', $user->id)));
        $pendingRequests = $pendingScope()->where('status', AccessRequestStatus::Pending->value)->count();
        $storageBytes = $canViewDocuments
            ? (int) DocumentVersion::whereIn('document_id', $visible()->select('documents.id'))->sum('size')
            : 0;

        return response()->json([
            'counts' => [
                'documents' => (int) $byStatus->sum(),
                'by_status' => $byStatus,
                'by_confidentiality' => $byConfidentiality,
                'my_documents' => Document::where('user_id', $user->id)->count(),
                'folders' => $user->can('folders.view') ? Folder::count() : 0,
                'favorites' => $user->favorites()->count(),
                'shared_with_me' => Share::query()->active()->forRecipient($user)->count(),
                'pending_access_requests' => $pendingRequests,
                'trash' => $canViewDocuments ? Document::onlyTrashed()->visibleTo($user)->count() : 0,
                'unread_notifications' => $user->unreadNotifications()->count(),
            ],
            'storage_bytes' => $storageBytes,
            'monthly_uploads' => collect($months)->map(fn (int $total, string $month) => ['month' => $month, 'total' => $total])->values(),
            'recent_documents' => $canViewDocuments
                ? $visible()->with(['owner:id,name', 'category:id,name', 'latestVersion'])->latest()->limit(6)->get()
                : [],
            'recent_activity' => ActivityLog::query()
                ->with('user:id,name')
                ->when(! $user->can('activity-logs.view'), fn ($q) => $q->where('user_id', $user->id))
                ->latest('created_at')
                ->limit(8)
                ->get(),
            ...$this->periodStats($user, $canViewDocuments, $period, $storageBytes, $pendingScope),
        ]);
    }

    /**
     * Bornes de la période choisie et de sa période de comparaison.
     *
     * @return array{key: string, start: CarbonImmutable, now: CarbonImmutable, end: CarbonImmutable, prev_start: CarbonImmutable, prev_end: CarbonImmutable, prev_same: CarbonImmutable}
     */
    private function period(string $key): array
    {
        $key = in_array($key, self::PERIODS, true) ? $key : 'week';
        $now = CarbonImmutable::now();

        [$start, $end, $prevStart, $prevEnd] = match ($key) {
            'day' => [$now->startOfDay(), $now->endOfDay(), $now->subDay()->startOfDay(), $now->subDay()->endOfDay()],
            'week' => [
                $now->startOfWeek(CarbonImmutable::MONDAY),
                $now->endOfWeek(CarbonImmutable::SUNDAY),
                $now->startOfWeek(CarbonImmutable::MONDAY)->subWeek(),
                $now->startOfWeek(CarbonImmutable::MONDAY)->subSecond(),
            ],
            'month' => [$now->startOfMonth(), $now->endOfMonth(), $now->startOfMonth()->subMonthNoOverflow(), $now->startOfMonth()->subSecond()],
            'year' => [$now->startOfYear(), $now->endOfYear(), $now->startOfYear()->subYear(), $now->startOfYear()->subSecond()],
        };

        // Même durée écoulée dans la période de comparaison (bornée à sa fin)
        $elapsed = $now->getTimestamp() - $start->getTimestamp();
        $prevSame = $prevStart->addSeconds($elapsed);
        if ($prevSame->greaterThan($prevEnd)) {
            $prevSame = $prevEnd;
        }

        return ['key' => $key, 'start' => $start, 'now' => $now, 'end' => $end, 'prev_start' => $prevStart, 'prev_end' => $prevEnd, 'prev_same' => $prevSame];
    }

    /** Index du « seau » (heure, jour ou mois) d'une date dans sa période. */
    private function bucket(string $key, \DateTimeInterface $date): int
    {
        $date = CarbonImmutable::instance($date);

        return match ($key) {
            'day' => (int) $date->format('G'),
            'week' => (int) $date->format('N') - 1,
            'month' => (int) $date->format('j') - 1,
            'year' => (int) $date->format('n') - 1,
        };
    }

    /** Nombre de seaux affichés sur le graphique. */
    private function bucketCount(array $p): int
    {
        return match ($p['key']) {
            'day' => 24,
            'week' => 7,
            'month' => max($p['start']->daysInMonth, $p['prev_start']->daysInMonth),
            'year' => 12,
        };
    }

    /**
     * @param  Collection<int, \DateTimeInterface>  $dates
     * @return list<int>
     */
    private function series(array $p, Collection $dates, int $count): array
    {
        $values = array_fill(0, $count, 0);
        foreach ($dates as $date) {
            $index = $this->bucket($p['key'], $date);
            if ($index >= 0 && $index < $count) {
                $values[$index]++;
            }
        }

        return $values;
    }

    private function documentMorph(): string
    {
        return (new Document)->getMorphClass();
    }

    /** Journal d'activité limité aux documents visibles par l'utilisateur. */
    private function documentLogs(User $user): Builder
    {
        return ActivityLog::query()
            ->where('subject_type', $this->documentMorph())
            ->whereIn('subject_id', Document::query()->visibleTo($user)->select('documents.id'));
    }

    private function periodStats(User $user, bool $canViewDocuments, array $p, int $storageBytes, \Closure $requestScope): array
    {
        $visible = fn () => Document::query()->visibleTo($user);
        $versions = fn () => DocumentVersion::query()->whereIn('document_id', $visible()->select('documents.id'));
        $count = $this->bucketCount($p);
        $between = fn (Builder $q, string $column, $from, $to) => $q->where($column, '>=', $from)->where($column, '<=', $to);

        // Seaux encore à venir dans la période en cours : null (la courbe s'arrête à maintenant)
        $currentBucket = $this->bucket($p['key'], $p['now']);
        $mask = fn (array $values) => array_map(fn ($v, $i) => $i > $currentBucket ? null : $v, $values, array_keys($values));

        $empty = array_fill(0, $count, 0);
        $uploadsCurrent = $uploadsPrevious = $downloadsCurrent = $empty;
        $kpis = [
            'documents' => ['value' => 0, 'start_value' => 0],
            'uploads' => ['value' => 0, 'previous' => 0],
            'storage' => ['value' => $storageBytes, 'start_value' => 0],
            'access_requests' => [
                'pending' => $requestScope()->where('status', AccessRequestStatus::Pending->value)->count(),
                'received' => $between($requestScope(), 'created_at', $p['start'], $p['now'])->count(),
                'previous_received' => $between($requestScope(), 'created_at', $p['prev_start'], $p['prev_same'])->count(),
            ],
            'downloads' => ['value' => 0, 'previous' => 0, 'users' => 0],
        ];
        $topDownloads = [];
        $topDocuments = [];
        $weekdays = array_fill(0, 7, 0);
        $classification = ['total' => 0, 'classified' => 0];
        $windowDays = match ($p['key']) {
            'day', 'week' => 28,
            'month' => 90,
            'year' => 365,
        };

        if ($canViewDocuments) {
            $kpis['documents'] = [
                'value' => $visible()->count(),
                'start_value' => $visible()->where('documents.created_at', '<', $p['start'])->count(),
            ];

            // Dépôts = fichiers déposés (premières versions et nouvelles versions)
            $currentDates = $between($versions(), 'created_at', $p['start'], $p['end'])->pluck('created_at');
            $previousDates = $between($versions(), 'created_at', $p['prev_start'], $p['prev_end'])->pluck('created_at');
            $uploadsCurrent = $this->series($p, $currentDates, $count);
            $uploadsPrevious = $this->series($p, $previousDates, $count);
            $kpis['uploads'] = [
                'value' => $currentDates->count(),
                'previous' => $previousDates->filter(fn ($d) => $d <= $p['prev_same'])->count(),
            ];
            $kpis['storage']['start_value'] = (int) $versions()->where('created_at', '<', $p['start'])->sum('size');

            // Téléchargements
            $downloads = fn () => $this->documentLogs($user)->where('action', self::DOWNLOAD_ACTION);
            $current = $between($downloads(), 'created_at', $p['start'], $p['now'])->get(['user_id', 'subject_id', 'created_at']);
            $downloadsCurrent = $this->series($p, $current->pluck('created_at'), $count);
            $kpis['downloads'] = [
                'value' => $current->count(),
                'previous' => $between($downloads(), 'created_at', $p['prev_start'], $p['prev_same'])->count(),
                'users' => $current->pluck('user_id')->filter()->unique()->count(),
            ];
            $topDownloadIds = $current->countBy('subject_id')->sortDesc()->take(3);
            $titles = Document::query()->whereIn('id', $topDownloadIds->keys())->get(['id', 'reference', 'title'])->keyBy('id');
            foreach ($topDownloadIds as $id => $total) {
                if ($doc = $titles->get($id)) {
                    $topDownloads[] = ['id' => $doc->id, 'reference' => $doc->reference, 'title' => $doc->title, 'total' => $total];
                }
            }

            // Documents les plus consultés sur la période
            $logs = $between($this->documentLogs($user), 'created_at', $p['start'], $p['now'])
                ->whereIn('action', [...self::VIEW_ACTIONS, self::DOWNLOAD_ACTION])
                ->get(['subject_id', 'action']);
            $stats = [];
            foreach ($logs as $log) {
                $stats[$log->subject_id] ??= ['views' => 0, 'downloads' => 0];
                $stats[$log->subject_id][$log->action === self::DOWNLOAD_ACTION ? 'downloads' : 'views']++;
            }
            uasort($stats, fn ($a, $b) => ($b['views'] + $b['downloads']) <=> ($a['views'] + $a['downloads']));
            $stats = array_slice($stats, 0, 5, true);
            if ($stats) {
                $docs = Document::query()->whereIn('id', array_keys($stats))->withCount('favoritedBy')
                    ->get(['id', 'reference', 'title', 'confidentiality'])->keyBy('id');
                foreach ($stats as $id => $row) {
                    if ($doc = $docs->get($id)) {
                        $topDocuments[] = [
                            'id' => $doc->id,
                            'reference' => $doc->reference,
                            'title' => $doc->title,
                            'confidentiality' => $doc->confidentiality,
                            'views' => $row['views'],
                            'downloads' => $row['downloads'],
                            'favorites' => (int) $doc->favorited_by_count,
                        ];
                    }
                }
            }

            // Jours les plus actifs (toutes actions sur les documents visibles)
            $activity = $this->documentLogs($user)
                ->where('created_at', '>=', $p['now']->subDays($windowDays)->startOfDay())
                ->pluck('created_at');
            foreach ($activity as $date) {
                $weekdays[(int) $date->format('N') - 1]++;
            }

            // Classement : dossier + catégorie + au moins une étiquette
            $classification = [
                'total' => $visible()->count(),
                'classified' => $visible()->whereNotNull('documents.folder_id')->whereNotNull('documents.category_id')
                    ->whereExists(fn ($q) => $q->select(DB::raw(1))->from('document_tag')->whereColumn('document_tag.document_id', 'documents.id'))
                    ->count(),
            ];
        }

        $iso = fn (CarbonImmutable $d) => $d->toIso8601String();

        return [
            'period' => [
                'key' => $p['key'],
                'current' => ['start' => $iso($p['start']), 'end' => $iso($p['end']), 'now' => $iso($p['now'])],
                'previous' => ['start' => $iso($p['prev_start']), 'end' => $iso($p['prev_end']), 'same_point' => $iso($p['prev_same'])],
            ],
            'kpis' => $kpis,
            'uploads_series' => [
                'current' => $mask($uploadsCurrent),
                'previous' => $uploadsPrevious,
            ],
            'downloads_series' => $mask($downloadsCurrent),
            'top_downloads' => $topDownloads,
            'top_documents' => $topDocuments,
            'weekday_activity' => ['window_days' => $windowDays, 'days' => $weekdays],
            'classification' => [...$classification, 'target' => (int) config('myged.dashboard_classification_target', 80)],
        ];
    }
}
