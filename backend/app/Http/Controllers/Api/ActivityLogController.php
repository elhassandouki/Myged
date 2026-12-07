<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use Illuminate\Http\Request;

/**
 * Journal d'activité en lecture seule (RG22 : insertions uniquement).
 * Avec activity-logs.view : tout le journal ; sinon : uniquement ses propres actions.
 */
class ActivityLogController extends Controller
{
    /** GET /api/activity-logs?action=document.&user_id=&q=&from=&to= */
    public function index(Request $request)
    {
        $user = $request->user();

        $logs = ActivityLog::query()
            ->with('user:id,name')
            ->when(! $user->can('activity-logs.view'), fn ($q) => $q->where('user_id', $user->id))
            ->when($request->filled('user_id') && $user->can('activity-logs.view'),
                fn ($q) => $q->where('user_id', $request->integer('user_id')))
            ->when($request->filled('action'), fn ($q) => $q->where('action', 'like', $request->string('action')->toString().'%'))
            ->when($request->filled('q'), function ($q) use ($request) {
                $term = '%'.$request->string('q')->trim()->toString().'%';
                $q->where(fn ($q) => $q->where('action', 'like', $term)->orWhere('description', 'like', $term));
            })
            ->when($request->filled('from'), fn ($q) => $q->whereDate('created_at', '>=', $request->date('from')))
            ->when($request->filled('to'), fn ($q) => $q->whereDate('created_at', '<=', $request->date('to')))
            ->latest('created_at')
            ->latest('id')
            ->paginate($request->integer('per_page', 50));

        return response()->json($logs);
    }
}
