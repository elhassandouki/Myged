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
use Illuminate\Http\Request;

/**
 * Indicateurs du tableau de bord. Toutes les statistiques de documents
 * respectent les droits de l'utilisateur (scope Document::visibleTo).
 */
class DashboardController extends Controller
{
    /** GET /api/dashboard */
    public function index(Request $request)
    {
        $user = $request->user();
        $canViewDocuments = $user->can('documents.view');
        $visible = fn () => Document::query()->visibleTo($user);

        $byStatus = $canViewDocuments
            ? $visible()->toBase()->selectRaw('documents.status as status, count(*) as total')->groupBy('documents.status')->pluck('total', 'status')
            : collect();
        $byConfidentiality = $canViewDocuments
            ? $visible()->toBase()->selectRaw('documents.confidentiality as confidentiality, count(*) as total')->groupBy('documents.confidentiality')->pluck('total', 'confidentiality')
            : collect();

        // Dépôts des 12 derniers mois (regroupés en PHP : indépendant du SGBD)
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

        $pendingRequests = AccessRequest::query()
            ->where('status', AccessRequestStatus::Pending->value)
            ->when(! $user->can('documents.view-all'), fn ($q) => $q->whereHas('document', fn ($d) => $d->where('user_id', $user->id)))
            ->count();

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
            'storage_bytes' => $canViewDocuments
                ? (int) DocumentVersion::whereIn('document_id', $visible()->select('documents.id'))->sum('size')
                : 0,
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
        ]);
    }
}
