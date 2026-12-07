<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

/** Notifications « base de données » de l'utilisateur connecté (table notifications). */
class NotificationController extends Controller
{
    /** GET /api/notifications?unread=1 */
    public function index(Request $request)
    {
        $user = $request->user();

        $notifications = $user->notifications()
            ->when($request->boolean('unread'), fn ($q) => $q->whereNull('read_at'))
            ->paginate($request->integer('per_page', 30));

        return response()->json([
            ...$notifications->toArray(),
            'unread_count' => $user->unreadNotifications()->count(),
        ]);
    }

    /** POST /api/notifications/{id}/read */
    public function markAsRead(Request $request, string $id)
    {
        $notification = $request->user()->notifications()->findOrFail($id);
        $notification->markAsRead();

        return response()->json($notification);
    }

    /** POST /api/notifications/read-all */
    public function markAllAsRead(Request $request)
    {
        $request->user()->unreadNotifications()->update(['read_at' => now()]);

        return response()->noContent();
    }

    /** DELETE /api/notifications/{id} */
    public function destroy(Request $request, string $id)
    {
        $request->user()->notifications()->findOrFail($id)->delete();

        return response()->noContent();
    }
}
