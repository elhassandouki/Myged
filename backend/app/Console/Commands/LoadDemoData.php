<?php

namespace App\Console\Commands;

use App\Support\FolderStorage;
use Database\Seeders\DemoSeeder;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\PermissionRegistrar;

/**
 * Remplace TOUTES les données de la plateforme par les données de
 * démonstration fictives (DemoSeeder), sans toucher à la structure de la base.
 *
 *   php artisan myged:demo-data           demande une confirmation
 *   php artisan myged:demo-data --force   sans confirmation
 *
 * Les rôles, les permissions et les comptes de présentation (admin@, archiviste@,
 * salma@, youssef@, karim@ … mot de passe « password ») sont conservés ou recréés.
 * À relancer la veille d'une présentation : les dates « récentes » sont
 * recalculées à partir du jour du chargement.
 */
class LoadDemoData extends Command
{
    protected $signature = 'myged:demo-data {--force : Ne pas demander de confirmation}';

    protected $description = 'Remplace les données de la plateforme par les données de démonstration fictives';

    /** Tables vidées (contenu seulement), dans un ordre sans conflit de clés étrangères */
    private const TABLES = [
        'activity_logs', 'notifications', 'favorites', 'comments', 'access_requests',
        'share_links', 'shares', 'document_tag', 'document_versions', 'documents',
        'tags', 'folders', 'categories', 'password_reset_tokens',
    ];

    public function handle(): int
    {
        $this->warn('Toutes les données actuelles vont être remplacées :');
        $this->line('  documents et fichiers, dossiers, catégories, étiquettes, partages, liens publics,');
        $this->line('  demandes d\'accès, commentaires, favoris, notifications, journal d\'activité,');
        $this->line('  services et utilisateurs (sauf les comptes de démonstration).');
        $this->line('  Conseil : faites d\'abord une sauvegarde (php artisan myged:backup).');

        if (! $this->option('force') && ! $this->confirm('Continuer ?', false)) {
            $this->info('Aucune modification.');

            return self::SUCCESS;
        }

        $keep = DemoSeeder::accountEmails();

        Schema::disableForeignKeyConstraints();
        try {
            foreach (self::TABLES as $table) {
                if (Schema::hasTable($table)) {
                    DB::table($table)->truncate();
                }
            }

            // Utilisateurs hors démonstration, et ce qui leur est rattaché
            $removed = DB::table('users')->whereNotIn('email', $keep)->pluck('id');
            if ($removed->isNotEmpty()) {
                DB::table('users')->whereIn('id', $removed)->delete();
                foreach (['model_has_roles', 'model_has_permissions'] as $pivot) {
                    if (Schema::hasTable($pivot)) {
                        DB::table($pivot)->where('model_type', \App\Models\User::class)->whereIn('model_id', $removed)->delete();
                    }
                }
                if (Schema::hasTable('personal_access_tokens')) {
                    DB::table('personal_access_tokens')->where('tokenable_type', \App\Models\User::class)->whereIn('tokenable_id', $removed)->delete();
                }
                if (Schema::hasTable('sessions')) {
                    DB::table('sessions')->whereIn('user_id', $removed)->delete();
                }
            }
            DB::table('users')->update(['department_id' => null]);
            DB::table('departments')->truncate();
        } finally {
            Schema::enableForeignKeyConstraints();
        }

        Storage::disk('local')->deleteDirectory(FolderStorage::ROOT);
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $this->call('db:seed', ['--class' => RolePermissionSeeder::class, '--force' => true]);
        $this->call('db:seed', ['--class' => DemoSeeder::class, '--force' => true]);

        $this->newLine();
        $this->table(['Compte', 'Mot de passe', 'Rôle'], [
            ['admin@ged.test', 'password', 'Administrateur'],
            ['archiviste@ged.test', 'password', 'Archiviste'],
            ['salma@ged.test', 'password', 'Employé (Affaires estudiantines)'],
            ['youssef@ged.test', 'password', 'Employé (Finance)'],
            ['karim@ged.test', 'password', 'Lecteur'],
        ]);
        $this->info('Données de démonstration prêtes. Code de réinitialisation du mot de passe en démonstration : 0000.');

        return self::SUCCESS;
    }
}
