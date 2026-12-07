<?php

namespace Tests\Feature\Api;

use App\Models\AccessRequest;
use App\Models\Category;
use App\Models\Department;
use App\Models\Document;
use App\Models\Folder;
use App\Models\Share;
use App\Models\Tag;
use App\Models\User;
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
        $this->get(parse_url($link['url'], PHP_URL_PATH))->assertOk();
        $this->actingAs($this->employee)->putJson("/api/share-links/{$link['id']}", ['is_active' => false])
            ->assertOk()->assertJsonPath('is_usable', false);
        $this->get(parse_url($link['url'], PHP_URL_PATH))->assertStatus(410);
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
}
