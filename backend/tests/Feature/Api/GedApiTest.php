<?php

namespace Tests\Feature\Api;

use App\Models\AccessRequest;
use App\Models\Category;
use App\Models\Comment;
use App\Models\Department;
use App\Models\Document;
use App\Models\Folder;
use App\Models\Share;
use App\Models\Tag;
use App\Models\User;
use App\Support\BackupState;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * Tests d'intégration de l'API GED utilisée par le front React.
 * Base SQLite en mémoire (phpunit.xml) : la base MySQL de développement n'est pas touchée.
 *
 *   php artisan test --filter=GedApiTest
 */
class GedApiTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private User $employee;
    private User $reader;
    private Department $rh;
    private Department $fin;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Storage::fake('public');

        $this->seed(RolePermissionSeeder::class);
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $dg = Department::create(['name' => 'Direction générale', 'code' => 'DG']);
        $this->rh = Department::create(['name' => 'Ressources humaines', 'code' => 'RH']);
        $this->fin = Department::create(['name' => 'Finance', 'code' => 'FIN']);

        $this->admin = $this->makeUser('admin@ged.test', $dg, 'admin');
        $this->employee = $this->makeUser('salma@ged.test', $this->rh, 'employe');
        $this->reader = $this->makeUser('karim@ged.test', $this->fin, 'lecteur');
    }

    private function makeUser(string $email, Department $department, string $role): User
    {
        $user = User::create([
            'name' => ucfirst(strtok($email, '@')),
            'email' => $email,
            'password' => 'password',
            'department_id' => $department->id,
            'is_active' => true,
        ]);
        $user->syncRoles([$role]);

        return $user;
    }

    private function uploadDocument(User $user, array $attributes = []): Document
    {
        $response = $this->actingAs($user)->post('/api/documents', [
            'title' => 'Règlement intérieur',
            'confidentiality' => 'internal',
            'file' => UploadedFile::fake()->create('reglement.pdf', 50, 'application/pdf'),
            ...$attributes,
        ], ['Accept' => 'application/json']);

        $response->assertCreated();

        return Document::findOrFail($response->json('id'));
    }

    public function test_login_me_and_logout(): void
    {
        // Le domaine du Referer doit figurer dans sanctum.stateful, quelle que soit la valeur de SANCTUM_STATEFUL_DOMAINS du .env
        config(['sanctum.stateful' => ['localhost']]);
        $stateful = ['Referer' => 'http://localhost', 'Accept' => 'application/json'];

        $this->postJson('/api/login', ['email' => 'salma@ged.test', 'password' => 'bad'], $stateful)
            ->assertStatus(422);

        $this->postJson('/api/login', ['email' => 'salma@ged.test', 'password' => 'password'], $stateful)
            ->assertOk()
            ->assertJsonPath('user.email', 'salma@ged.test')
            ->assertJsonPath('roles.0', 'employe');

        $this->getJson('/api/me', $stateful)->assertOk()
            ->assertJsonPath('permissions', fn ($permissions) => in_array('documents.create', $permissions, true));
    }

    public function test_lookups_are_readable_by_any_authenticated_user(): void
    {
        Category::create(['code' => 'ADM', 'name' => 'Administratif']);
        Tag::create(['name' => 'urgent', 'color' => '#DC2626']);

        // Sans connexion : 401 (à tester avant actingAs, qui reste actif pour toute la suite du test)
        $this->getJson('/api/lookups')->assertUnauthorized();

        $this->actingAs($this->reader)->getJson('/api/lookups')
            ->assertOk()
            ->assertJsonCount(1, 'categories')
            ->assertJsonCount(1, 'tags')
            ->assertJsonCount(3, 'departments')
            ->assertJsonStructure(['departments', 'users', 'categories', 'folders', 'tags', 'documents', 'roles']);
    }

    public function test_document_lifecycle(): void
    {
        $tag = Tag::create(['name' => 'urgent']);
        $document = $this->uploadDocument($this->employee, ['status' => 'draft', 'tags' => [$tag->id]]);

        $this->assertMatchesRegularExpression('/^DOC-\d{4}-\d{6}$/', $document->reference);

        // Publication du brouillon + métadonnées
        $this->actingAs($this->employee)->putJson("/api/documents/{$document->id}", ['status' => 'active', 'title' => 'Règlement 2026'])
            ->assertOk()->assertJsonPath('status', 'active')->assertJsonPath('title', 'Règlement 2026');

        // Nouvelle version, fiche, aperçu, téléchargement
        $this->actingAs($this->employee)->post("/api/documents/{$document->id}/versions",
            ['file' => UploadedFile::fake()->create('v2.pdf', 20, 'application/pdf'), 'change_note' => 'MAJ'],
            ['Accept' => 'application/json'])->assertCreated()->assertJsonPath('version_number', 2);

        $this->actingAs($this->employee)->getJson("/api/documents/{$document->id}")
            ->assertOk()
            ->assertJsonCount(2, 'document.versions')
            ->assertJsonPath('can.share', true)
            ->assertJsonPath('is_favorite', false);

        $this->actingAs($this->employee)->get("/api/documents/{$document->id}/preview")->assertOk();
        $this->actingAs($this->employee)->get("/api/documents/{$document->id}/download?version=1")->assertOk();
        $this->actingAs($this->employee)->getJson("/api/document-versions?document_id={$document->id}")
            ->assertOk()->assertJsonPath('total', 2);

        // Corbeille, restauration, suppression définitive (admin)
        $this->actingAs($this->employee)->deleteJson("/api/documents/{$document->id}")->assertNoContent();
        $this->actingAs($this->employee)->getJson('/api/documents?trashed=1')->assertJsonPath('total', 1);
        $this->actingAs($this->employee)->postJson("/api/documents/{$document->id}/restore")->assertOk();
        $this->actingAs($this->employee)->deleteJson("/api/documents/{$document->id}")->assertNoContent();
        $this->actingAs($this->employee)->deleteJson("/api/documents/{$document->id}/force")->assertForbidden();
        $this->actingAs($this->admin)->deleteJson("/api/documents/{$document->id}/force")->assertNoContent();
        $this->assertDatabaseMissing('documents', ['id' => $document->id]);
        $this->assertDatabaseMissing('document_versions', ['document_id' => $document->id]);
    }

    public function test_reader_cannot_create_or_see_other_department_internal_documents(): void
    {
        $document = $this->uploadDocument($this->employee);

        $this->actingAs($this->reader)->post('/api/documents', [
            'title' => 'X', 'confidentiality' => 'public',
            'file' => UploadedFile::fake()->create('x.pdf', 1, 'application/pdf'),
        ], ['Accept' => 'application/json'])->assertForbidden();

        $this->actingAs($this->reader)->getJson("/api/documents/{$document->id}")->assertForbidden();
        $this->actingAs($this->reader)->getJson('/api/documents')->assertOk()->assertJsonPath('total', 0);
    }

    public function test_shares_links_and_notifications(): void
    {
        $document = $this->uploadDocument($this->employee, ['confidentiality' => 'confidential']);

        // Partage avec un utilisateur -> notification
        $share = $this->actingAs($this->employee)->postJson("/api/documents/{$document->id}/shares", [
            'user_id' => $this->reader->id, 'access_level' => 'view',
        ])->assertCreated()->json();

        $this->actingAs($this->reader)->getJson("/api/documents/{$document->id}")->assertOk()->assertJsonPath('access_level', 'view');
        $this->actingAs($this->reader)->getJson('/api/notifications')->assertOk()->assertJsonPath('unread_count', 1);
        $this->actingAs($this->reader)->getJson('/api/shares?scope=received')->assertOk()->assertJsonPath('total', 1);

        $this->actingAs($this->employee)->putJson("/api/shares/{$share['id']}", ['access_level' => 'download'])
            ->assertOk()->assertJsonPath('access_level', 'download');
        $this->actingAs($this->reader)->putJson("/api/shares/{$share['id']}", ['access_level' => 'edit'])->assertForbidden();

        // Partage de dossier à un département, puis suppression
        $folder = Folder::create(['name' => 'RH', 'user_id' => $this->employee->id, 'department_id' => $this->rh->id]);
        $folderShare = $this->actingAs($this->employee)->postJson("/api/folders/{$folder->id}/shares", [
            'department_id' => $this->fin->id, 'access_level' => 'view',
        ])->assertCreated()->json();
        $this->actingAs($this->employee)->deleteJson("/api/shares/{$folderShare['id']}")->assertNoContent();

        // Lien public : création, liste, désactivation, accès public refusé
        $link = $this->actingAs($this->employee)->postJson("/api/documents/{$document->id}/links", [
            'access_level' => 'download', 'max_downloads' => 2,
        ])->assertCreated()->json();
        $this->actingAs($this->employee)->getJson('/api/share-links')->assertOk()->assertJsonPath('data.0.is_usable', true);
        // L'adresse remise est la page publique du front : /l/{token}
        $this->assertStringContainsString('/l/', $link['url']);
        $publicPath = '/api/public/links/'.basename(parse_url($link['url'], PHP_URL_PATH));
        $this->get($publicPath)->assertOk();
        $this->actingAs($this->employee)->putJson("/api/share-links/{$link['id']}", ['is_active' => false])
            ->assertOk()->assertJsonPath('is_usable', false);
        $this->get($publicPath)->assertStatus(410);
        $this->actingAs($this->employee)->deleteJson("/api/share-links/{$link['id']}")->assertNoContent();

        // Notifications : lecture
        $this->actingAs($this->reader)->postJson('/api/notifications/read-all')->assertNoContent();
        $this->actingAs($this->reader)->getJson('/api/notifications')->assertJsonPath('unread_count', 0);
    }

    public function test_access_request_flow(): void
    {
        $document = $this->uploadDocument($this->employee, ['confidentiality' => 'confidential']);

        $this->actingAs($this->reader)->postJson('/api/access-requests', [
            'document_reference' => 'DOC-INCONNU', 'requested_level' => 'view',
        ])->assertStatus(422)->assertJsonValidationErrors('document_reference');

        $request = $this->actingAs($this->reader)->postJson('/api/access-requests', [
            'document_reference' => $document->reference, 'requested_level' => 'download', 'reason' => 'Contrôle',
        ])->assertCreated()->json();

        $this->actingAs($this->reader)->postJson('/api/access-requests', [
            'document_id' => $document->id, 'requested_level' => 'download',
        ])->assertStatus(422);

        $this->actingAs($this->employee)->getJson('/api/access-requests?scope=to_review')
            ->assertOk()->assertJsonPath('data.0.can_review', true);
        $this->actingAs($this->reader)->postJson("/api/access-requests/{$request['id']}/approve")->assertForbidden();
        $this->actingAs($this->employee)->postJson("/api/access-requests/{$request['id']}/approve", ['response' => 'OK'])
            ->assertOk()->assertJsonPath('status', 'approved');

        $this->assertDatabaseHas('shares', ['document_id' => $document->id, 'user_id' => $this->reader->id, 'access_level' => 'download']);
        $this->actingAs($this->employee)->postJson("/api/access-requests/{$request['id']}/reject")->assertStatus(422);
        $this->assertSame(1, AccessRequest::count());
    }

    public function test_favorites_comments_activity_and_dashboard(): void
    {
        $document = $this->uploadDocument($this->employee, ['confidentiality' => 'public']);

        $this->actingAs($this->reader)->postJson('/api/favorites', ['document_id' => $document->id])->assertCreated();
        $this->actingAs($this->reader)->getJson('/api/favorites')->assertOk()->assertJsonPath('data.0.document_id', $document->id);
        $this->actingAs($this->reader)->deleteJson("/api/favorites/{$document->id}")->assertNoContent();

        $comment = $this->actingAs($this->reader)->postJson('/api/comments', ['document_id' => $document->id, 'body' => 'Question'])
            ->assertCreated()->json();
        $this->actingAs($this->employee)->putJson("/api/comments/{$comment['id']}", ['body' => 'X'])->assertForbidden();
        $this->actingAs($this->reader)->putJson("/api/comments/{$comment['id']}", ['body' => 'Question ?'])->assertOk();
        $this->actingAs($this->employee)->getJson("/api/comments?document_id={$document->id}")->assertOk()->assertJsonPath('total', 1);
        $this->actingAs($this->employee)->deleteJson("/api/comments/{$comment['id']}")->assertNoContent(); // propriétaire du document

        $this->actingAs($this->admin)->getJson('/api/activity-logs?action=document.')->assertOk()->assertJsonPath('data.0.action', fn ($a) => str_starts_with($a, 'document.'));
        $this->actingAs($this->reader)->getJson('/api/activity-logs')->assertOk()
            ->assertJsonPath('data', fn ($rows) => collect($rows)->every(fn ($row) => $row['user_id'] === $this->reader->id));

        $this->actingAs($this->employee)->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('counts.documents', 1)
            ->assertJsonCount(12, 'monthly_uploads');
    }

    public function test_users_roles_and_permissions_administration(): void
    {
        // Garde explicite : après une requête passée par auth:sanctum, la garde par défaut devient « sanctum »
        // alors que les rôles sont enregistrés sur la garde « web ».
        $employeRole = Role::findByName('employe', 'web');

        $user = $this->actingAs($this->admin)->postJson('/api/users', [
            'name' => 'Nouveau', 'email' => 'new@ged.test', 'password' => 'secret123',
            'department_id' => $this->rh->id, 'role_ids' => [$employeRole->id],
        ])->assertCreated()->assertJsonPath('role_ids.0', $employeRole->id)->json();

        $this->actingAs($this->employee)->getJson('/api/users')->assertForbidden();
        $this->actingAs($this->admin)->putJson("/api/users/{$user['id']}", [
            'name' => 'Nouveau', 'email' => 'new@ged.test', 'is_active' => false,
        ])->assertOk()->assertJsonPath('is_active', false);
        $this->actingAs($this->admin)->putJson("/api/users/{$this->admin->id}", [
            'name' => 'Admin', 'email' => 'admin@ged.test', 'is_active' => false,
        ])->assertStatus(422);

        // Un utilisateur propriétaire de documents ne peut pas être supprimé (FK RESTRICT)
        $this->uploadDocument($this->employee);
        $this->actingAs($this->admin)->deleteJson("/api/users/{$this->employee->id}")->assertStatus(409);
        $this->actingAs($this->admin)->deleteJson("/api/users/{$user['id']}")->assertNoContent();

        // Rôles / permissions
        $role = $this->actingAs($this->admin)->postJson('/api/roles', ['name' => 'auditeur', 'permission_ids' => [1, 8]])
            ->assertCreated()->assertJsonCount(2, 'permission_ids')->json();
        $adminRole = Role::findByName('admin', 'web');
        $this->actingAs($this->admin)->deleteJson("/api/roles/{$adminRole->id}")->assertStatus(422);
        $this->actingAs($this->admin)->deleteJson("/api/roles/{$role['id']}")->assertNoContent();

        $permission = $this->actingAs($this->admin)->postJson('/api/permissions', ['name' => 'reports.view'])->assertCreated()->json();
        $this->actingAs($this->admin)->getJson('/api/permissions')->assertOk()->assertJsonFragment(['name' => 'reports.view', 'is_system' => false]);
        $this->actingAs($this->admin)->deleteJson('/api/permissions/1')->assertStatus(422);
        $this->actingAs($this->admin)->deleteJson("/api/permissions/{$permission['id']}")->assertNoContent();
    }

    public function test_catalog_endpoints_and_profile(): void
    {
        $category = $this->actingAs($this->admin)->postJson('/api/categories', ['code' => 'ADM', 'name' => 'Administratif'])
            ->assertCreated()->json();
        $this->actingAs($this->admin)->putJson("/api/categories/{$category['id']}", ['code' => 'ADM', 'name' => 'Admin', 'parent_id' => $category['id']])
            ->assertStatus(422);
        $this->actingAs($this->employee)->postJson('/api/tags', ['name' => 'x'])->assertForbidden();

        $parent = $this->actingAs($this->employee)->postJson('/api/folders', ['name' => 'RH'])->assertCreated()->json();
        $child = $this->actingAs($this->employee)->postJson('/api/folders', ['name' => 'Contrats', 'parent_id' => $parent['id']])->assertCreated()->json();
        $this->assertSame("/{$parent['id']}/{$child['id']}/", Folder::find($child['id'])->path);

        // Département : lecture pour departments.manage OU users.manage
        $this->actingAs($this->admin)->getJson('/api/departments')->assertOk()->assertJsonPath('total', 3);

        // Profil
        $this->actingAs($this->employee)->post('/api/me', [
            'name' => 'Salma B.', 'email' => 'salma@ged.test', 'phone' => '0600000000',
            'avatar' => UploadedFile::fake()->create('avatar.png', 10, 'image/png'),
        ], ['Accept' => 'application/json'])->assertOk()->assertJsonPath('user.name', 'Salma B.');
        Storage::disk('public')->assertExists($this->employee->fresh()->avatar_path);

        $this->actingAs($this->employee)->putJson('/api/me/password', [
            'current_password' => 'wrong', 'password' => 'newpassword', 'password_confirmation' => 'newpassword',
        ])->assertStatus(422);
        $this->actingAs($this->employee)->putJson('/api/me/password', [
            'current_password' => 'password', 'password' => 'newpassword', 'password_confirmation' => 'newpassword',
        ])->assertNoContent();
    }

    public function test_share_model_exclusivity_is_enforced(): void
    {
        $document = $this->uploadDocument($this->employee);

        $this->actingAs($this->employee)->postJson("/api/documents/{$document->id}/shares", [
            'user_id' => $this->reader->id, 'department_id' => $this->fin->id, 'access_level' => 'view',
        ])->assertStatus(422);

        $this->assertSame(0, Share::count());
    }

    // ------------------------------------------------------------------
    // MYGED 16/12 : nouvelles fonctions
    // ------------------------------------------------------------------

    public function test_password_protected_link_opens_through_public_page(): void
    {
        $document = $this->uploadDocument($this->employee);
        $link = $this->actingAs($this->employee)->postJson("/api/documents/{$document->id}/links", [
            'access_level' => 'view', 'password' => 'secret123',
        ])->assertCreated()->json();
        $token = basename(parse_url($link['url'], PHP_URL_PATH));
        $this->app['auth']->forgetGuards();

        $this->getJson("/api/public/links/{$token}/info")->assertOk()
            ->assertJsonPath('has_password', true)
            ->assertJsonPath('available', true)
            ->assertJsonPath('title', $document->title);

        // L'ancienne adresse ne sert plus le fichier : elle renvoie vers la page de saisie
        $this->get("/api/public/links/{$token}")->assertRedirect($link['url']);

        $this->postJson("/api/public/links/{$token}/open", ['password' => 'mauvais'])->assertForbidden();
        $response = $this->post("/api/public/links/{$token}/open", ['password' => 'secret123']);
        $response->assertOk();
        $this->assertSame('nosniff', $response->headers->get('X-Content-Type-Options'));
        $this->assertStringStartsWith('inline', (string) $response->headers->get('Content-Disposition'));

        // Document mis à la corbeille : 410 au lieu d'une erreur 500
        $this->actingAs($this->employee)->deleteJson("/api/documents/{$document->id}")->assertNoContent();
        $this->app['auth']->forgetGuards();
        $this->postJson("/api/public/links/{$token}/open", ['password' => 'secret123'])->assertStatus(410);
        $this->getJson("/api/public/links/{$token}/info")->assertOk()->assertJsonPath('available', false);
    }

    public function test_access_request_document_search(): void
    {
        $public = $this->uploadDocument($this->employee, ['title' => 'Facture fournisseur mars', 'confidentiality' => 'public']);
        $secret = $this->uploadDocument($this->employee, ['title' => 'Facture dossier sensible', 'confidentiality' => 'confidential']);

        $results = $this->actingAs($this->reader)->getJson('/api/access-requests/documents?q=fact')->assertOk()->json();
        $ids = array_column($results, 'id');
        $this->assertContains($public->id, $ids);
        $this->assertNotContains($secret->id, $ids, 'Le titre d\'un document confidentiel ne doit pas apparaître');

        // Référence exacte : le document confidentiel est proposé
        $byRef = $this->actingAs($this->reader)->getJson('/api/access-requests/documents?q='.urlencode($secret->reference))->json();
        $this->assertSame($secret->id, $byRef[0]['id']);
        $this->assertNull($byRef[0]['access_level']);

        $this->actingAs($this->reader)->postJson('/api/access-requests', [
            'document_id' => $secret->id, 'requested_level' => 'view',
        ])->assertCreated();
        $again = $this->actingAs($this->reader)->getJson('/api/access-requests/documents?q='.urlencode($secret->reference))->json();
        $this->assertTrue($again[0]['pending']);
    }

    public function test_comment_replies(): void
    {
        $document = $this->uploadDocument($this->employee, ['confidentiality' => 'public']);
        $root = $this->actingAs($this->employee)->postJson('/api/comments', [
            'document_id' => $document->id, 'body' => 'Merci de relire la page 2.',
        ])->assertCreated()->json();

        $reply = $this->actingAs($this->reader)->postJson('/api/comments', [
            'document_id' => $document->id, 'parent_id' => $root['id'], 'body' => 'C\'est fait.',
        ])->assertCreated()->json();
        $this->assertSame($root['id'], $reply['parent_id']);

        // Répondre à une réponse rattache au commentaire principal (un seul niveau)
        $nested = $this->actingAs($this->employee)->postJson('/api/comments', [
            'document_id' => $document->id, 'parent_id' => $reply['id'], 'body' => 'Parfait.',
        ])->assertCreated()->json();
        $this->assertSame($root['id'], $nested['parent_id']);

        $comments = $this->actingAs($this->employee)->getJson("/api/documents/{$document->id}")->json('document.comments');
        $this->assertCount(1, $comments);
        $this->assertCount(2, $comments[0]['replies']);

        // L'auteur du commentaire est prévenu
        $this->assertSame(1, $this->employee->fresh()->notifications()->where('data->kind', 'comment_reply')->count());

        // Supprimer le commentaire principal supprime les réponses
        $this->actingAs($this->employee)->deleteJson("/api/comments/{$root['id']}")->assertNoContent();
        $this->assertSame(0, Comment::count());
    }

    public function test_personal_tags_are_private_and_searchable(): void
    {
        $default = Tag::create(['name' => 'À traiter', 'color' => '#DC2626']);

        $mine = $this->actingAs($this->employee)->postJson('/api/my-tags', ['name' => 'Projet Alpha'])->assertCreated()->json();
        // Même nom qu'une étiquette par défaut : réutilisée, pas de doublon
        $this->actingAs($this->employee)->postJson('/api/my-tags', ['name' => 'à traiter'])->assertOk()->assertJsonPath('id', $default->id);

        $document = $this->uploadDocument($this->employee, ['confidentiality' => 'public', 'tags' => [$default->id, $mine['id']]]);

        // Le lecteur ne voit ni ne peut utiliser l'étiquette personnelle
        $this->actingAs($this->reader)->getJson('/api/lookups')->assertJsonMissing(['name' => 'Projet Alpha']);
        $tags = $this->actingAs($this->reader)->getJson("/api/documents/{$document->id}")->json('document.tags');
        $this->assertSame(['À traiter'], array_column($tags, 'name'));
        $other = $this->makeUser('autre@ged.test', $this->fin, 'employe');
        $this->actingAs($other)->post('/api/documents', [
            'title' => 'X', 'confidentiality' => 'internal', 'tags' => [$mine['id']],
            'file' => UploadedFile::fake()->create('x.pdf', 10, 'application/pdf'),
        ], ['Accept' => 'application/json'])->assertStatus(422)->assertJsonValidationErrors('tags.0');

        // Recherche par étiquette (filtre et texte libre)
        $this->actingAs($this->employee)->getJson("/api/documents?tag_id={$mine['id']}")->assertJsonPath('total', 1);
        $this->actingAs($this->employee)->getJson('/api/documents?q=Alpha')->assertJsonPath('total', 1);
        $this->actingAs($this->reader)->getJson('/api/documents?q=Alpha')->assertJsonPath('total', 0);

        // Un autre utilisateur qui modifie les étiquettes ne retire pas celles des autres
        $admin = $this->makeUser('admin2@ged.test', $this->rh, 'admin');
        $this->actingAs($admin)->putJson("/api/documents/{$document->id}", ['tags' => []])->assertOk();
        $this->assertSame([$mine['id']], $document->fresh()->tags()->pluck('tags.id')->all());

        $this->actingAs($this->reader)->deleteJson("/api/my-tags/{$mine['id']}")->assertForbidden();
        $this->actingAs($this->employee)->deleteJson("/api/my-tags/{$mine['id']}")->assertNoContent();
    }

    public function test_document_list_reports_real_rights_per_document(): void
    {
        $document = $this->uploadDocument($this->employee, ['confidentiality' => 'confidential']);
        $colleague = $this->makeUser('collegue@ged.test', $this->fin, 'employe');

        $this->actingAs($this->employee)->postJson("/api/documents/{$document->id}/shares", [
            'user_id' => $colleague->id, 'access_level' => 'view',
        ])->assertCreated();

        $row = $this->actingAs($colleague)->getJson('/api/documents')->json('data.0');
        $this->assertSame('view', $row['access_level']);
        $this->assertFalse($row['can']['update']);
        $this->assertFalse($row['can']['download']);
        $this->actingAs($colleague)->putJson("/api/documents/{$document->id}", ['title' => 'Piraté'])->assertForbidden();

        // Partage sans date d'expiration : reste actif ; avec une date passée : n'est plus valable
        $share = Share::where('user_id', $colleague->id)->first();
        $this->assertNull($share->expires_at);
        $share->update(['access_level' => 'edit']);
        $this->assertTrue($this->actingAs($colleague)->getJson('/api/documents')->json('data.0.can.update'));
        $share->forceFill(['expires_at' => now()->subMinute()])->save();
        $this->actingAs($colleague)->getJson('/api/documents')->assertJsonPath('total', 0);
    }

    public function test_new_version_rejects_unsafe_files_and_explains_limits(): void
    {
        $document = $this->uploadDocument($this->employee);

        $this->actingAs($this->employee)->post("/api/documents/{$document->id}/versions", [
            'file' => UploadedFile::fake()->createWithContent('page.html', '<script>alert(1)</script>'),
        ], ['Accept' => 'application/json'])->assertStatus(422)->assertJsonValidationErrors('file');

        $this->actingAs($this->employee)->post("/api/documents/{$document->id}/versions", [
            'file' => UploadedFile::fake()->create('v2.pdf', 50, 'application/pdf'),
        ], ['Accept' => 'application/json'])->assertCreated()->assertJsonPath('version_number', 2);

        $this->actingAs($this->employee)->getJson('/api/lookups')
            ->assertJsonStructure(['upload' => ['max_bytes', 'allowed_extensions']]);
    }

    public function test_folders_exist_in_storage_and_files_follow_them(): void
    {
        $folder = $this->actingAs($this->employee)->postJson('/api/folders', ['name' => 'Examens: S1'])->assertCreated()->json();
        Storage::disk('local')->assertExists('GED/Examens- S1');

        $document = $this->uploadDocument($this->employee, ['folder_id' => $folder['id']]);
        $path = $document->latestVersion->file_path;
        $this->assertSame('GED/Examens- S1/'.$document->reference.' - v1 - reglement.pdf', $path);
        Storage::disk('local')->assertExists($path);

        // Renommer le dossier déplace le répertoire et met à jour les chemins
        $this->actingAs($this->employee)->putJson("/api/folders/{$folder['id']}", ['name' => 'Examens S1 (session 1)'])->assertOk();
        $newPath = $document->latestVersion()->first()->file_path;
        $this->assertSame('GED/Examens S1 (session 1)/'.$document->reference.' - v1 - reglement.pdf', $newPath);
        Storage::disk('local')->assertExists($newPath);
        Storage::disk('local')->assertMissing($path);

        // Changer le document de dossier déplace ses fichiers
        $this->actingAs($this->employee)->putJson("/api/documents/{$document->id}", ['folder_id' => null])->assertOk();
        $moved = $document->latestVersion()->first()->file_path;
        $this->assertStringStartsWith('GED/_Sans dossier/', $moved);
        Storage::disk('local')->assertExists($moved);
        $this->actingAs($this->employee)->get("/api/documents/{$document->id}/download")->assertOk();

        // Changer le niveau d'un partage sans le recréer
        $share = $this->actingAs($this->employee)->postJson("/api/documents/{$document->id}/shares", [
            'user_id' => $this->reader->id, 'access_level' => 'view',
        ])->assertCreated()->json();
        $this->actingAs($this->employee)->putJson("/api/shares/{$share['id']}", ['access_level' => 'edit', 'expires_at' => null])
            ->assertOk()->assertJsonPath('access_level', 'edit');
    }

    public function test_dashboard_compares_the_selected_period(): void
    {
        // Semaine dernière (mercredi 9 décembre)
        $this->travelTo(now()->setDate(2026, 12, 9)->setTime(10, 0));
        $old = $this->uploadDocument($this->employee, ['confidentiality' => 'public']);

        // Cette semaine (mercredi 16 décembre) : 2 dépôts, dont un bien classé
        $this->travelTo(now()->setDate(2026, 12, 16)->setTime(9, 0));
        $folder = Folder::create(['name' => 'Scolarité', 'user_id' => $this->employee->id]);
        $category = Category::create(['code' => 'NOT', 'name' => 'Notes']);
        $tag = Tag::create(['name' => 'Examens']);
        $classified = $this->uploadDocument($this->employee, [
            'confidentiality' => 'public', 'folder_id' => $folder->id, 'category_id' => $category->id, 'tags' => [$tag->id],
        ]);
        $this->uploadDocument($this->employee, ['confidentiality' => 'internal']);
        $this->actingAs($this->reader)->get("/api/documents/{$classified->id}/download")->assertOk();
        $this->actingAs($this->reader)->getJson("/api/documents/{$classified->id}")->assertOk();
        $this->actingAs($this->employee)->get("/api/documents/{$classified->id}/download")->assertOk();

        $this->travelTo(now()->setTime(15, 0));
        $week = $this->actingAs($this->employee)->getJson('/api/dashboard?period=week')->assertOk();
        $week->assertJsonPath('period.key', 'week')
            ->assertJsonPath('kpis.documents.value', 3)
            ->assertJsonPath('kpis.documents.start_value', 1)
            ->assertJsonPath('kpis.uploads.value', 2)
            ->assertJsonPath('kpis.uploads.previous', 1)
            ->assertJsonPath('kpis.downloads.value', 2)
            ->assertJsonPath('kpis.downloads.users', 2)
            ->assertJsonPath('top_downloads.0.id', $classified->id)
            ->assertJsonPath('top_documents.0.id', $classified->id)
            ->assertJsonPath('top_documents.0.views', 1)
            ->assertJsonPath('top_documents.0.downloads', 2)
            ->assertJsonPath('classification.total', 3)
            ->assertJsonPath('classification.classified', 1)
            ->assertJsonPath('classification.target', 80)
            ->assertJsonCount(7, 'uploads_series.current')
            ->assertJsonPath('uploads_series.current.2', 2)      // mercredi
            ->assertJsonPath('uploads_series.current.3', null)   // jeudi : pas encore arrivé
            ->assertJsonPath('uploads_series.previous.2', 1);
        $this->assertGreaterThan(0, $week->json('kpis.storage.value'));
        $this->assertSame(array_sum($week->json('weekday_activity.days')), $week->json('weekday_activity.days.2'));

        $this->actingAs($this->employee)->getJson('/api/dashboard?period=day')->assertOk()
            ->assertJsonCount(24, 'uploads_series.current')
            ->assertJsonPath('kpis.uploads.value', 2)
            ->assertJsonPath('kpis.uploads.previous', 0);
        $this->actingAs($this->employee)->getJson('/api/dashboard?period=year')->assertOk()
            ->assertJsonCount(12, 'uploads_series.previous')
            ->assertJsonPath('uploads_series.current.11', 3);

        // Le lecteur (autre département) ne voit que les documents publics
        $this->actingAs($this->reader)->getJson('/api/dashboard?period=month')->assertOk()
            ->assertJsonPath('kpis.documents.value', 2)
            ->assertJsonCount(31, 'uploads_series.current');
    }

    public function test_backups_run_on_request_and_can_be_downloaded(): void
    {
        $source = sys_get_temp_dir().'/myged-backup-src-'.uniqid();
        mkdir($source.'/private/GED/Scolarité', 0777, true);
        file_put_contents($source.'/private/GED/Scolarité/DOC-2026-000001 - v1 - calendrier.pdf', '%PDF-1.4 test');
        Storage::fake('backups');
        Storage::fake('google');
        $this->app->instance(BackupState::class, new BackupState($source.'/state.json'));
        config([
            'myged.backup.google' => ['client_id' => 'id', 'client_secret' => 'secret', 'refresh_token' => 'token', 'folder' => null],
            'backup.backup.destination.disks' => ['backups', 'google'],
            'backup.monitor_backups.0.disks' => ['backups', 'google'],
            'backup.backup.source.databases' => [],
            'backup.backup.source.files.include' => [$source.'/private'],
            'backup.backup.source.files.relative_path' => $source,
            'backup.backup.temporary_directory' => $source.'/tmp',
        ]);
        // Les commandes spatie lisent la configuration à leur création : on les recrée
        $this->app->forgetInstance(\Spatie\Backup\Config\Config::class);
        $this->app[\Illuminate\Contracts\Console\Kernel::class]->setArtisan(null);

        $this->actingAs($this->reader)->getJson('/api/backups')->assertForbidden();
        $this->actingAs($this->reader)->postJson('/api/backups/run')->assertForbidden();

        $this->actingAs($this->admin)->getJson('/api/backups')->assertOk()
            ->assertJsonPath('settings.time', '22:00')
            ->assertJsonPath('settings.encrypted', false)
            ->assertJsonPath('settings.google_configured', true)
            ->assertJsonPath('destinations.0.disk', 'backups')
            ->assertJsonPath('destinations.0.status', 'empty')
            ->assertJsonPath('destinations.1.disk', 'google')
            ->assertJsonPath('requested', null);

        // « Sauvegarder maintenant » : la demande attend le planificateur
        $this->actingAs($this->admin)->postJson('/api/backups/run')->assertStatus(202)
            ->assertJsonPath('requested.user', $this->admin->name);
        $this->assertDatabaseHas('activity_logs', ['action' => 'backup.requested', 'user_id' => $this->admin->id]);

        $this->artisan('myged:backup --pending')->assertSuccessful();
        $this->assertCount(1, Storage::disk('backups')->allFiles());
        $this->assertCount(1, Storage::disk('google')->allFiles());

        $overview = $this->actingAs($this->admin)->getJson('/api/backups')->assertOk()
            ->assertJsonPath('requested', null)
            ->assertJsonPath('running', null)
            ->assertJsonPath('last.status', 'success')
            ->assertJsonPath('last.trigger', 'manual')
            ->assertJsonPath('last.user', $this->admin->name)
            ->assertJsonPath('destinations.0.status', 'ok')
            ->assertJsonPath('destinations.0.count', 1)
            ->assertJsonPath('destinations.1.status', 'ok');
        $this->assertSame(2, collect($overview->json('history'))->where('action', 'backup.succeeded')->count());

        // Sans demande, la tâche de chaque minute ne fait rien
        $this->artisan('myged:backup --pending')->assertSuccessful();
        $this->assertCount(1, Storage::disk('backups')->allFiles());

        // Téléchargement : uniquement une archive listée
        $path = $overview->json('destinations.0.backups.0.path');
        $download = $this->actingAs($this->admin)->get('/api/backups/download?disk=backups&path='.urlencode($path));
        $download->assertOk()->assertHeader('Content-Type', 'application/zip');
        $this->assertStringStartsWith('PK', $download->streamedContent());
        $this->actingAs($this->admin)->getJson('/api/backups/download?disk=backups&path='.urlencode('../../.env'))->assertNotFound();
        $this->actingAs($this->admin)->getJson('/api/backups/download?disk=local&path='.urlencode($path))->assertNotFound();
        $this->actingAs($this->reader)->getJson('/api/backups/download?disk=backups&path='.urlencode($path))->assertForbidden();

        // Google Drive injoignable : la copie locale est gardée, l'administrateur est prévenu
        config(['filesystems.disks.google' => ['driver' => 'inexistant']]);
        Storage::forgetDisk('google');
        $this->travel(2)->seconds();
        $this->artisan('myged:backup')->assertSuccessful();
        $this->assertCount(2, Storage::disk('backups')->allFiles());
        $this->actingAs($this->admin)->getJson('/api/backups')->assertOk()
            ->assertJsonPath('last.status', 'partial')
            ->assertJsonPath('last.failed', ['google'])
            ->assertJsonPath('destinations.1.status', 'unreachable');
        $failure = \App\Models\ActivityLog::where('action', 'backup.failed')->latest('id')->first();
        $this->assertStringNotContainsString('.php:', $failure->description);
        $this->assertSame('backup', $this->admin->fresh()->notifications()->first()?->data['kind']);
        $this->assertSame(0, $this->employee->fresh()->notifications()->count());
    }
}
