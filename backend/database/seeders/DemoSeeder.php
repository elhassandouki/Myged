<?php

namespace Database\Seeders;

use App\Enums\AccessRequestStatus;
use App\Models\AccessRequest;
use App\Models\Category;
use App\Models\Comment;
use App\Models\Department;
use App\Models\Document;
use App\Models\DocumentVersion;
use App\Models\Folder;
use App\Models\Share;
use App\Models\ShareLink;
use App\Models\Tag;
use App\Models\User;
use App\Notifications\AccessRequestUpdated;
use App\Notifications\CommentReplied;
use App\Notifications\DocumentShared;
use App\Support\FolderStorage;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * MYGED : données de démonstration FICTIVES d'E-docyra, pour présenter chaque
 * fonctionnalité (voir le « Guide des données de démonstration »).
 *
 * Source : database/seeders/demo/demo-data.json et les fichiers de
 * database/seeders/demo/files (PDF, Word, Excel, PowerPoint, images, CSV).
 * Les dates relatives (« il y a 3 jours ») sont calculées au moment du
 * chargement : le tableau de bord montre toujours une activité récente.
 *
 * Les comptes de présentation gardent leur e-mail, leur rôle et le mot de
 * passe « password ».
 *
 *   php artisan myged:demo-data          remplace toutes les données par celles-ci
 *   php artisan migrate:fresh --seed     base neuve avec ces données
 */
class DemoSeeder extends Seeder
{
    public const DATA_DIR = __DIR__.'/demo';

    private CarbonImmutable $now;

    /** @var array<string, Department> */
    private array $departments = [];

    /** @var array<string, User> */
    private array $users = [];

    /** @var array<string, Category> */
    private array $categories = [];

    /** @var array<string, Folder> */
    private array $folders = [];

    /** @var array<string, Tag> */
    private array $tags = [];

    /** @var array<string, Document> */
    private array $documents = [];

    /** @var array<string, array<string, mixed>> données JSON de chaque document */
    private array $documentData = [];

    /** @var list<array<string, mixed>> */
    private array $logs = [];

    /** @var list<array<string, mixed>> */
    private array $notifications = [];

    /** Les adresses e-mail des comptes de démonstration */
    public static function accountEmails(): array
    {
        return array_column(self::data()['users'], 'email');
    }

    public static function data(): array
    {
        $json = file_get_contents(self::DATA_DIR.'/demo-data.json');
        if ($json === false) {
            throw new RuntimeException('Fichier introuvable : database/seeders/demo/demo-data.json');
        }

        return json_decode($json, true, flags: JSON_THROW_ON_ERROR);
    }

    public function run(): void
    {
        if (Document::withTrashed()->exists()) {
            $this->command?->warn('Des documents existent déjà : données de démonstration non chargées.');
            $this->command?->line('Pour tout remplacer par les données de démonstration : php artisan myged:demo-data');

            return;
        }

        $this->now = CarbonImmutable::now();
        mt_srand(2027); // tirages reproductibles
        $data = self::data();

        DB::transaction(function () use ($data) {
            $this->seedOrganisation($data);
            $this->seedDocuments($data['documents']);
            $this->seedShares($data['shares']);
            $this->seedLinks($data['links']);
            $this->seedAccessRequests($data['access_requests']);
            $this->seedComments($data['comments']);
            $this->seedFavorites($data['favorites']);
            $this->seedUsageActivity($data['users']);
            $this->flush();
        });

        $this->command?->info(sprintf(
            'Données de démonstration chargées : %d documents, %d utilisateurs, %d entrées du journal.',
            count($this->documents), count($this->users), DB::table('activity_logs')->count(),
        ));
    }

    // ------------------------------------------------------------------
    // Organisation : services, comptes, catégories, dossiers, étiquettes
    // ------------------------------------------------------------------

    private function seedOrganisation(array $data): void
    {
        foreach ($data['departments'] as $row) {
            $this->departments[$row['code']] = Department::updateOrCreate(
                ['code' => $row['code']],
                ['name' => $row['name'], 'description' => $row['description']],
            );
        }

        foreach ($data['users'] as $row) {
            $user = User::firstOrNew(['email' => $row['email']]);
            $user->forceFill([
                'name' => $row['name'],
                'password' => 'password',
                'department_id' => $this->departments[$row['department']]->id,
                'phone' => $row['phone'],
                'is_active' => $row['active'],
                'last_login_at' => $this->at($row['last_login']),
                'email_verified_at' => $user->email_verified_at ?? $this->at('2026-06-01 09:00'),
            ]);
            if (! $user->exists) {
                $user->created_at = $this->at('2026-06-01 09:00');
            }
            $user->save();
            $user->syncRoles([$row['role']]);
            $this->users[$row['email']] = $user;
        }

        foreach ($data['categories'] as $row) {
            $this->categories[$row['code']] = Category::updateOrCreate(['code' => $row['code']], [
                'parent_id' => $row['parent'] ? $this->categories[$row['parent']]->id : null,
                'name' => $row['name'],
                'description' => $row['description'],
            ]);
        }

        foreach ($data['folders'] as $row) {
            $folder = Folder::create([
                'parent_id' => $row['parent'] ? $this->folders[$row['parent']]->id : null,
                'user_id' => $this->users[$row['owner']]->id,
                'department_id' => $this->departments[$row['department']]->id,
                'name' => $row['name'],
                'description' => $row['description'],
            ]);
            $this->stamp($folder, $this->at('2026-06-01 09:00'));
            if ($row['deleted_at']) {
                $folder->delete();
                $folder->forceFill(['deleted_at' => $this->at($row['deleted_at'])])->saveQuietly();
            }
            $this->folders[$row['key']] = $folder;
        }

        foreach ($data['tags'] as $row) {
            $this->tags[$row['name'].'|'.($row['owner'] ?? '')] = Tag::create([
                'name' => $row['name'],
                'color' => $row['color'],
                'user_id' => $row['owner'] ? $this->users[$row['owner']]->id : null,
            ]);
        }
    }

    // ------------------------------------------------------------------
    // Documents, versions (vrais fichiers) et texte recherchable
    // ------------------------------------------------------------------

    private function seedDocuments(array $documents): void
    {
        $disk = Storage::disk('local');

        // Dans l'ordre des dépôts : les références DOC-AAAA-NNNNNN suivent le calendrier
        usort($documents, fn ($a, $b) => $this->at($a['versions'][0]['at']) <=> $this->at($b['versions'][0]['at']));

        foreach ($documents as $row) {
            $owner = $this->users[$row['owner']];
            $folder = $row['folder'] ? $this->folders[$row['folder']] : null;
            $versions = $row['versions'];
            $createdAt = $this->at($versions[0]['at']);
            $updatedAt = $this->at(end($versions)['at']);

            $document = new Document([
                'title' => $row['title'],
                'description' => $row['description'],
                'folder_id' => $folder?->id,
                'category_id' => $row['category'] ? $this->categories[$row['category']]->id : null,
                'user_id' => $owner->id,
                'department_id' => $owner->department_id,
                'status' => $row['status'],
                'confidentiality' => $row['confidentiality'],
                'document_date' => $row['document_date'] ? $this->at($row['document_date'])->toDateString() : null,
                'archived_at' => $row['archived_at'] ? $this->at($row['archived_at']) : null,
                'content_text' => end($versions)['text'],
            ]);
            $document->created_at = $createdAt;
            $document->updated_at = $updatedAt;
            $document->save(); // la référence DOC-AAAA-NNNNNN est attribuée ici

            foreach ($versions as $version) {
                $source = self::DATA_DIR.'/files/'.$version['file'];
                if (! is_file($source)) {
                    throw new RuntimeException('Fichier de démonstration manquant : '.$version['file']);
                }
                $path = FolderStorage::ensure($folder).'/'.FolderStorage::fileName($document, $version['number'], $version['file']);
                $disk->put($path, file_get_contents($source));

                $model = new DocumentVersion([
                    'document_id' => $document->id,
                    'user_id' => $owner->id,
                    'version_number' => $version['number'],
                    'original_name' => $version['file'],
                    'file_path' => $path,
                    'mime_type' => $version['mime'],
                    'extension' => strtolower(pathinfo($version['file'], PATHINFO_EXTENSION)),
                    'size' => filesize($source),
                    'checksum' => hash_file('sha256', $source),
                    'change_note' => $version['note'],
                ]);
                $model->created_at = $model->updated_at = $this->at($version['at']);
                $model->save();

                $this->log($owner, $version['number'] === 1 ? 'document.created' : 'document.version_uploaded', $document,
                    $this->at($version['at']), $version['number'] === 1 ? $document->title : null,
                    $version['number'] === 1 ? [] : ['version' => $version['number']]);
            }

            $tagIds = [];
            foreach ($row['tags'] as $name) {
                $tag = $this->tags[$name.'|'] ?? $this->tags[$name.'|'.$row['owner']] ?? null;
                if ($tag) {
                    $tagIds[] = $tag->id;
                }
            }
            $document->tags()->sync($tagIds);

            if ($row['archived_at']) {
                $this->log($owner, 'document.archived', $document, $this->at($row['archived_at']));
            }
            if ($row['deleted_at']) {
                $document->delete();
                $document->forceFill(['deleted_at' => $this->at($row['deleted_at'])])->saveQuietly();
                $this->log($owner, 'document.deleted', $document, $this->at($row['deleted_at']));
            }

            $this->documents[$row['key']] = $document;
            $this->documentData[$row['key']] = $row;
        }
    }

    // ------------------------------------------------------------------
    // Partages, liens publics, demandes d'accès, commentaires, favoris
    // ------------------------------------------------------------------

    private function seedShares(array $shares): void
    {
        foreach ($shares as $row) {
            $this->createShare($row);
        }
    }

    private function createShare(array $row): Share
    {
        $by = $this->users[$row['by']];
        $toDepartment = str_starts_with($row['to'], 'dept:') ? $this->departments[substr($row['to'], 5)] : null;
        $toUser = $toDepartment ? null : $this->users[$row['to']];
        $at = $this->at($row['at']);

        $share = new Share([
            'document_id' => isset($row['doc']) ? $this->documents[$row['doc']]->id : null,
            'folder_id' => isset($row['folder']) ? $this->folders[$row['folder']]->id : null,
            'shared_by' => $by->id,
            'user_id' => $toUser?->id,
            'department_id' => $toDepartment?->id,
            'access_level' => $row['level'],
            'expires_at' => $row['expires'] ? $this->at($row['expires']) : null,
        ]);
        $share->created_at = $share->updated_at = $at;
        $share->save();

        $subject = $share->document_id ? $this->documents[$row['doc']] : $this->folders[$row['folder']];
        $this->log($by, $share->document_id ? 'document.shared' : 'folder.shared', $subject, $at, null, array_filter([
            'user_id' => $toUser?->id, 'department_id' => $toDepartment?->id, 'access_level' => $row['level'],
        ]));

        $recipients = $toUser
            ? collect([$toUser])
            : collect($this->users)->filter(fn (User $u) => $u->department_id === $toDepartment->id && $u->is_active);
        foreach ($recipients as $recipient) {
            if ($recipient->id !== $by->id) {
                $this->notify($recipient, new DocumentShared($share), $at, $row['read'] ?? true);
            }
        }

        return $share;
    }

    private function seedLinks(array $links): void
    {
        foreach ($links as $row) {
            $document = $this->documents[$row['doc']];
            $by = $this->users[$row['by']];
            $at = $this->at($row['at']);

            $link = new ShareLink([
                'document_id' => $document->id,
                'user_id' => $by->id,
                'password' => $row['password'],
                'access_level' => $row['level'],
                'expires_at' => $row['expires'] ? $this->at($row['expires']) : null,
                'max_downloads' => $row['max'],
                'is_active' => $row['active'],
            ]);
            $link->token = $row['token'];
            $link->download_count = $row['count'];
            $link->created_at = $link->updated_at = $at;
            $link->save();

            $this->log($by, 'share_link.created', $document, $at);

            // Ouvertures du lien par des visiteurs sans compte
            $end = $link->expires_at && $link->expires_at->lt($this->now) ? CarbonImmutable::instance($link->expires_at) : $this->now;
            $visits = min($row['count'], 12);
            for ($i = 0; $i < $visits; $i++) {
                $when = $this->randomBetween($at, $end);
                $this->log(null, 'share_link.accessed', $document, $when, null, ['link_id' => $link->id]);
            }
        }
    }

    private function seedAccessRequests(array $requests): void
    {
        foreach ($requests as $row) {
            $document = $this->documents[$row['doc']];
            $requester = $this->users[$row['user']];
            $at = $this->at($row['at']);

            $request = new AccessRequest([
                'document_id' => $document->id,
                'user_id' => $requester->id,
                'requested_level' => $row['level'],
                'reason' => $row['reason'],
            ]);
            $request->status = AccessRequestStatus::Pending;
            $request->created_at = $request->updated_at = $at;
            $request->save();

            $this->log($requester, 'access_request.created', $document, $at);
            $owner = $this->users[$this->documentData[$row['doc']]['owner']];
            $this->notify($owner, new AccessRequestUpdated($request, 'created'), $at, $row['status'] !== 'pending');

            if ($row['status'] === 'pending') {
                continue;
            }

            $by = $this->users[$row['by']];
            $processed = $this->at($row['processed']);
            $request->forceFill([
                'status' => $row['status'],
                'response' => $row['response'],
                'processed_by' => $by->id,
                'processed_at' => $processed,
                'updated_at' => $processed,
            ])->saveQuietly();

            if ($row['status'] === 'approved') {
                $share = $this->createShare([
                    'doc' => $row['doc'], 'by' => $row['by'], 'to' => $row['user'], 'level' => $row['level'],
                    'at' => $row['processed'], 'expires' => null, 'read' => true,
                ]);
                $this->log($by, 'access_request.approved', $document, $processed, null, ['share_id' => $share->id]);
            } else {
                $this->log($by, 'access_request.rejected', $document, $processed);
            }
            $this->notify($requester, new AccessRequestUpdated($request, $row['status']), $processed, $row['read']);
        }
    }

    private function seedComments(array $threads): void
    {
        foreach ($threads as $row) {
            $document = $this->documents[$row['doc']];
            $parent = null;
            $readFlags = $row['read'];

            foreach ($row['thread'] as $index => $entry) {
                $author = $this->users[$entry['user']];
                $at = $this->at($entry['at']);
                $comment = new Comment([
                    'document_id' => $document->id,
                    'user_id' => $author->id,
                    'parent_id' => $parent?->id,
                    'body' => $entry['body'],
                ]);
                $comment->created_at = $comment->updated_at = $at;
                $comment->save();

                $this->log($author, $parent ? 'comment.replied' : 'comment.created', $document, $at);

                if ($parent && $parent->user_id !== $author->id) {
                    $this->notify($parent->author, new CommentReplied($comment), $at, (bool) array_shift($readFlags));
                }
                $parent ??= $comment;
            }
        }
    }

    private function seedFavorites(array $favorites): void
    {
        $rows = [];
        foreach ($favorites as $email => $keys) {
            foreach ($keys as $i => $key) {
                $at = $this->at('-'.(20 - $i * 3).'d@10:00');
                $rows[] = [
                    'user_id' => $this->users[$email]->id,
                    'document_id' => $this->documents[$key]->id,
                    'created_at' => $at,
                    'updated_at' => $at,
                ];
            }
        }
        DB::table('favorites')->insert($rows);
    }

    // ------------------------------------------------------------------
    // Journal : connexions, consultations, aperçus et téléchargements
    // ------------------------------------------------------------------

    private function seedUsageActivity(array $users): void
    {
        $active = collect($users)->filter(fn ($u) => $u['active'])->map(fn ($u) => $this->users[$u['email']])->values();

        // Ce que chaque utilisateur peut voir (mêmes règles que la plateforme)
        $visible = [];
        foreach ($active as $user) {
            $visible[$user->id] = Document::visibleTo($user)->pluck('documents.id')->flip()->all();
        }

        // Connexions : jours ouvrés des 6 dernières semaines + dernière connexion
        $assiduity = ['admin' => 0.9, 'archiviste' => 0.8, 'employe' => 0.65, 'lecteur' => 0.35];
        foreach ($users as $row) {
            $user = $this->users[$row['email']];
            if ($row['active']) {
                for ($d = 1; $d <= 42; $d++) {
                    $day = $this->now->subDays($d);
                    if ($day->isWeekday() && mt_rand() / mt_getrandmax() < $assiduity[$row['role']]) {
                        $this->log($user, 'auth.login', $user, $day->setTime(8 + mt_rand(0, 2), mt_rand(0, 59)));
                    }
                }
            }
            $this->log($user, 'auth.login', $user, $this->at($row['last_login']));
        }

        $documents = collect($this->documents)->filter(fn (Document $d) => ! $d->trashed());
        $versionsAt = [];
        foreach ($this->documentData as $key => $row) {
            $versionsAt[$key] = array_map(fn ($v) => $this->at($v['at']), $row['versions']);
        }

        $kinds = ['document.viewed' => 13, 'document.previewed' => 6, 'document.downloaded' => 7];
        for ($d = 300; $d >= 0; $d--) {
            $day = $this->now->subDays($d)->startOfDay();
            $weekFactor = match (true) {
                $day->isSaturday() => 0.25,
                $day->isSunday() => 0.08,
                default => 1.0,
            };
            // Adoption progressive d'E-docyra, et une semaine en cours plus active
            $trend = match (true) {
                $d > 90 => 0.22,
                $d > 45 => 0.5,
                $d > 21 => 0.75,
                $d > 7 => 0.9,
                default => 1.15,
            };
            $dayStart = $day->setTime(8, 0);
            $dayEnd = $d === 0 ? $this->now->subMinutes(5) : $day->setTime(18, 30);
            if ($dayEnd->lte($dayStart)) {
                continue;
            }

            foreach ($kinds as $action => $base) {
                $count = (int) round($base * $weekFactor * $trend * (0.7 + mt_rand(0, 60) / 100));
                for ($i = 0; $i < $count; $i++) {
                    $when = $this->randomBetween($dayStart, $dayEnd);
                    $user = $active[mt_rand(0, $active->count() - 1)];
                    $choices = [];
                    foreach ($documents as $key => $document) {
                        if (isset($visible[$user->id][$document->id]) && $versionsAt[$key][0]->lt($when)) {
                            $choices[$key] = $this->documentData[$key]['popularity'];
                        }
                    }
                    if ($choices === []) {
                        continue;
                    }
                    $key = $this->weightedPick($choices);
                    $version = count(array_filter($versionsAt[$key], fn ($t) => $t->lte($when)));
                    $this->log($user, $action, $this->documents[$key], $when, null,
                        $action === 'document.viewed' ? [] : ['version' => max(1, $version)]);
                }
            }
        }
    }

    // ------------------------------------------------------------------
    // Outils
    // ------------------------------------------------------------------

    /**
     * Date absolue (« 2026-10-15 09:12 ») ou relative au chargement :
     * « -40m », « -3h », « -2d@14:30 » (il y a 2 jours à 14 h 30), « +15d ».
     */
    private function at(string $spec): CarbonImmutable
    {
        if (preg_match('/^-(\d+)m$/', $spec, $m)) {
            return $this->now->subMinutes((int) $m[1]);
        }
        if (preg_match('/^-(\d+)h$/', $spec, $m)) {
            return $this->now->subHours((int) $m[1]);
        }
        if (preg_match('/^([+-])(\d+)d(?:@(\d{2}):(\d{2}))?$/', $spec, $m)) {
            $day = $m[1] === '-' ? $this->now->subDays((int) $m[2]) : $this->now->addDays((int) $m[2]);

            return isset($m[3]) ? $day->setTime((int) $m[3], (int) $m[4]) : $day;
        }

        return CarbonImmutable::parse($spec);
    }

    private function randomBetween(CarbonImmutable $from, CarbonImmutable $to): CarbonImmutable
    {
        $span = max(1, $to->getTimestamp() - $from->getTimestamp());

        return $from->addSeconds(mt_rand(0, $span));
    }

    /** @param array<string, float|int> $weights */
    private function weightedPick(array $weights): string
    {
        $total = array_sum($weights);
        $r = mt_rand() / mt_getrandmax() * $total;
        foreach ($weights as $key => $weight) {
            $r -= $weight;
            if ($r <= 0) {
                return (string) $key;
            }
        }

        return (string) array_key_last($weights);
    }

    private function stamp($model, CarbonImmutable $at): void
    {
        $model->timestamps = false;
        $model->forceFill(['created_at' => $at, 'updated_at' => $at])->saveQuietly();
        $model->timestamps = true;
    }

    private function log(?User $user, string $action, $subject, CarbonImmutable $at, ?string $description = null, array $properties = []): void
    {
        $this->logs[] = [
            'user_id' => $user?->id,
            'action' => $action,
            'subject_type' => $subject?->getMorphClass(),
            'subject_id' => $subject?->getKey(),
            'description' => $description,
            'properties' => $properties ? json_encode($properties) : null,
            'ip_address' => $user ? '10.0.0.'.(10 + $user->id) : '196.200.'.mt_rand(1, 254).'.'.mt_rand(1, 254),
            'user_agent' => $user ? 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 (données de démonstration)' : 'Visiteur du lien public',
            'created_at' => $at->format('Y-m-d H:i:s'),
        ];
    }

    private function notify(User $user, Notification $notification, CarbonImmutable $at, bool $read): void
    {
        $this->notifications[] = [
            'id' => (string) Str::uuid(),
            'type' => $notification::class,
            'notifiable_type' => $user->getMorphClass(),
            'notifiable_id' => $user->id,
            'data' => json_encode($notification->toArray($user), JSON_UNESCAPED_UNICODE),
            'read_at' => $read ? $at->addHours(2)->min($this->now)->format('Y-m-d H:i:s') : null,
            'created_at' => $at->format('Y-m-d H:i:s'),
            'updated_at' => $at->format('Y-m-d H:i:s'),
        ];
    }

    private function flush(): void
    {
        usort($this->logs, fn ($a, $b) => strcmp($a['created_at'], $b['created_at']));
        foreach (array_chunk($this->logs, 400) as $chunk) {
            DB::table('activity_logs')->insert($chunk);
        }
        foreach (array_chunk($this->notifications, 200) as $chunk) {
            DB::table('notifications')->insert($chunk);
        }
        Carbon::setTestNow(); // sécurité : aucune date figée ne reste après le chargement
    }
}
