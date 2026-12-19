<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Support\BackgroundArtisan;
use App\Support\BackupOverview;
use App\Support\BackupState;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/**
 * Page « Sauvegardes » (administrateur uniquement).
 *
 *   GET  /api/backups            état, archives, historique
 *   POST /api/backups/run        « Sauvegarder maintenant » (démarrée aussitôt en arrière-plan,
 *                                sinon par le planificateur dans la minute)
 *   GET  /api/backups/download   ?disk=backups|google&path=… télécharge une archive
 */
class BackupController extends Controller
{
    public function index(BackupOverview $overview)
    {
        Gate::authorize('backups.manage');

        return response()->json($overview->toArray());
    }

    public function run(Request $request, BackupState $state, BackupOverview $overview)
    {
        Gate::authorize('backups.manage');

        if ($state->isRunning()) {
            return response()->json(['message' => 'Une sauvegarde est déjà en cours.'], 409);
        }
        if (! $state->pendingRequest()) {
            $state->request($request->user()->id);
            ActivityLog::record('backup.requested', null, null);
        }

        // Démarrage immédiat en arrière-plan ; sinon le planificateur la lance dans la minute
        $launched = BackgroundArtisan::start(['myged:backup', '--pending']);
        if ($launched) {
            usleep(800_000); // laisse à la sauvegarde le temps de se signaler « en cours »
        }

        return response()->json([...$overview->toArray(), 'launched' => $launched], 202);
    }

    public function download(Request $request, BackupOverview $overview)
    {
        Gate::authorize('backups.manage');

        $data = $request->validate([
            'disk' => ['required', 'string'],
            'path' => ['required', 'string', 'max:500'],
        ]);

        // Seules les archives listées par la destination peuvent être téléchargées
        $backup = $overview->findBackup($data['disk'], $data['path']);
        abort_if($backup === null, 404, 'Archive introuvable.');

        ActivityLog::record('backup.downloaded', null, basename($backup->path()), ['disk' => $data['disk']]);

        $stream = $backup->stream();

        return response()->streamDownload(function () use ($stream) {
            fpassthru($stream);
            if (is_resource($stream)) {
                fclose($stream);
            }
        }, basename($backup->path()), [
            'Content-Type' => 'application/zip',
            'Content-Length' => (string) (int) $backup->sizeInBytes(),
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
