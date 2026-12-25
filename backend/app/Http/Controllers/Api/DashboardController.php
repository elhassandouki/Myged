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
 * GET /api/dashboard?period=day|week|month|year|custom (semaine par défaut)
 *   day    : aujourd'hui, comparé à hier            (24 heures)
 *   week   : cette semaine, comparée à la précédente (lundi → dimanche)
 *   month  : ce mois-ci, comparé au mois dernier     (jours du mois)
 *   year   : cette année, comparée à l'année dernière (12 mois)
 *   custom : du date_from au date_to (AAAA-MM-JJ), comparé à la période de même
 *            durée qui la précède ; par heure (un jour), par jour (jusqu'à 92 jours)
 *            ou par mois au-delà.
 *
 * Les évolutions des indicateurs comparent la période en cours à la même durée
 * écoulée dans la période de comparaison (ex. lundi → samedi 15 h des deux semaines).
 * Les regroupements par heure / jour / mois sont faits en PHP : indépendants du SGBD.
 */
class DashboardController extends Controller
{
    private const PERIODS = ['day', 'week', 'month', 'year', 'custom'];

    /** Période personnalisée : au-delà, regroupement par mois. */
    private const CUSTOM_DAILY_MAX = 92;

    private const VIEW_ACTIONS = ['document.viewed', 'document.previewed'];

    private const DOWNLOAD_ACTION = 'document.downloaded';

    /** GET /api/dashboard */
    public function index(Request $request)
    {
        $user = $request->user();
        $canViewDocuments = $user->can('documents.view');
        $visible = fn () => Document::query()->visibleTo($user);
        $period = $this->period(
            (string) $request->query('period', 'week'),
            $request->query('date_from'),
            $request->query('date_to'),
        );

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
            // En-tête et pied de page du rapport PDF (mêmes réglages que les e-mails)
            'report' => [
                'city' => (string) config('myged.mail.city', 'Agadir'),
                'website' => (string) config('myged.mail.website', 'www.e-docyra.com'),
                'date' => now()->toDateString(),
            ],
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
     * @return array{key: string, unit: string, days: int, start: CarbonImmutable, now: CarbonImmutable, end: CarbonImmutable, prev_start: CarbonImmutable, prev_end: CarbonImmutable, prev_same: CarbonImmutable}
     */
    private function period(string $key, mixed $from = null, mixed $to = null): array
    {
        $key = in_array($key, self::PERIODS, true) ? $key : 'week';
        $now = CarbonImmutable::now();

        if ($key === 'custom') {
            $custom = $this->customPeriod($now, $from, $to);
            if ($custom) {
                return $custom;
            }
            $key = 'week'; // dates absentes ou invalides : semaine en cours
        }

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

        $unit = match ($key) {
            'day' => 'hour',
            'year' => 'month',
            default => 'day',
        };

        return [
            'key' => $key, 'unit' => $unit, 'days' => (int) round($start->diffInDays($end->addSecond())),
            'start' => $start, 'now' => $now, 'end' => $end,
            'prev_start' => $prevStart, 'prev_end' => $prevEnd, 'prev_same' => $prevSame,
        ];
    }

    /**
     * Période personnalisée « du … au … » (dates incluses). Une date à venir est
     * ramenée à aujourd'hui ; des dates inversées sont remises dans l'ordre.
     * La comparaison porte sur la période de même durée juste avant.
     */
    private function customPeriod(CarbonImmutable $now, mixed $from, mixed $to): ?array
    {
        $parse = function (mixed $value): ?CarbonImmutable {
            if (! is_string($value) || ! preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
                return null;
            }
            try {
                $date = CarbonImmutable::createFromFormat('!Y-m-d', $value);
            } catch (\Throwable) {
                return null;
            }

            return $date && $date->format('Y-m-d') === $value ? $date : null;
        };

        $from = $parse($from);
        $to = $parse($to);
        if (! $from || ! $to) {
            return null;
        }
        if ($from->greaterThan($to)) {
            [$from, $to] = [$to, $from];
        }
        $today = $now->startOfDay();
        $to = $to->greaterThan($today) ? $today : $to;
        $from = $from->greaterThan($to) ? $to : $from;
        // Au plus 10 ans : au-delà, le graphique n'a plus de sens
        $from = $from->lessThan($to->subYears(10)) ? $to->subYears(10) : $from;

        $start = $from->startOfDay();
        $end = $to->endOfDay();
        $days = (int) round($start->diffInDays($end->addSecond()));
        $prevStart = $start->subDays($days);
        $prevEnd = $start->subSecond();
        $current = $now->lessThan($end) ? $now : $end;
        $prevSame = $prevStart->addSeconds($current->getTimestamp() - $start->getTimestamp());
        if ($prevSame->greaterThan($prevEnd)) {
            $prevSame = $prevEnd;
        }
        $unit = $days === 1 ? 'hour' : ($days <= self::CUSTOM_DAILY_MAX ? 'day' : 'month');

        return [
            'key' => 'custom', 'unit' => $unit, 'days' => $days,
            'start' => $start, 'now' => $current, 'end' => $end,
            'prev_start' => $prevStart, 'prev_end' => $prevEnd, 'prev_same' => $prevSame,
        ];
    }

    /**
     * Index du « seau » (heure, jour ou mois) d'une date dans sa période.
     * Période personnalisée : compté depuis le début de la période ($origin).
     */
    private function bucket(array $p, \DateTimeInterface $date, ?CarbonImmutable $origin = null): int
    {
        $date = CarbonImmutable::instance($date);

        if ($p['key'] === 'custom') {
            $origin ??= $p['start'];

            return match ($p['unit']) {
                'hour' => (int) $date->format('G'),
                'day' => (int) round($origin->startOfDay()->diffInDays($date->startOfDay(), false)),
                default => ($date->year - $origin->year) * 12 + $date->month - $origin->month,
            };
        }

        return match ($p['key']) {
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
            'custom' => match ($p['unit']) {
                'hour' => 24,
                'day' => $p['days'],
                default => max(
                    $this->bucket($p, $p['end']) + 1,
                    $this->bucket($p, $p['prev_end'], $p['prev_start']) + 1,
                ),
            },
        };
    }

    /**
     * @param  Collection<int, \DateTimeInterface>  $dates
     * @return list<int>
     */
    private function series(array $p, Collection $dates, int $count, ?CarbonImmutable $origin = null): array
    {
        $values = array_fill(0, $count, 0);
        foreach ($dates as $date) {
            $index = $this->bucket($p, $date, $origin);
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
        $currentBucket = $this->bucket($p, $p['now']);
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
            'custom' => $p['days'] <= 31 ? 28 : ($p['days'] <= self::CUSTOM_DAILY_MAX ? 90 : 365),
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
            $uploadsPrevious = $this->series($p, $previousDates, $count, $p['prev_start']);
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
                'unit' => $p['unit'],
                'days' => $p['days'],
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
