<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Department;
use App\Models\Folder;
use App\Models\Tag;
use App\Models\User;
use Illuminate\Database\Seeder;

/** Données de démonstration. Mot de passe de tous les comptes : password */
class DemoSeeder extends Seeder
{
    public function run(): void
    {
        $dg = Department::firstOrCreate(['code' => 'DG'], ['name' => 'Direction générale']);
        $rh = Department::firstOrCreate(['code' => 'RH'], ['name' => 'Ressources humaines']);
        $fin = Department::firstOrCreate(['code' => 'FIN'], ['name' => 'Finance et comptabilité']);

        $accounts = [
            ['Admin GED', 'admin@ged.test', $dg, 'admin'],
            ['Nadia Archiviste', 'archiviste@ged.test', $dg, 'archiviste'],
            ['Salma RH', 'salma@ged.test', $rh, 'employe'],
            ['Youssef Finance', 'youssef@ged.test', $fin, 'employe'],
            ['Karim Lecteur', 'karim@ged.test', $rh, 'lecteur'],
        ];

        $users = [];
        foreach ($accounts as [$name, $email, $department, $role]) {
            $users[$email] = User::firstOrCreate(
                ['email' => $email],
                ['name' => $name, 'password' => 'password', 'department_id' => $department->id, 'is_active' => true]
            );
            $users[$email]->syncRoles([$role]);
        }

        // Plan de classement
        $adm = Category::firstOrCreate(['code' => 'ADM'], ['name' => 'Administratif']);
        Category::firstOrCreate(['code' => 'ADM-CTR'], ['name' => 'Contrats', 'parent_id' => $adm->id, 'retention_months' => 120]);
        $compta = Category::firstOrCreate(['code' => 'FIN'], ['name' => 'Comptabilité']);
        Category::firstOrCreate(['code' => 'FIN-FAC'], ['name' => 'Factures', 'parent_id' => $compta->id, 'retention_months' => 120]);
        Category::firstOrCreate(['code' => 'RH-DOS'], ['name' => 'Dossiers du personnel', 'retention_months' => 600]);

        // Arborescence de dossiers (le chemin "path" est calculé par le modèle)
        $salma = $users['salma@ged.test'];
        $youssef = $users['youssef@ged.test'];

        $dossierRh = Folder::firstOrCreate(['name' => 'Ressources humaines', 'parent_id' => null],
            ['user_id' => $salma->id, 'department_id' => $rh->id]);
        Folder::firstOrCreate(['name' => 'Contrats 2026', 'parent_id' => $dossierRh->id],
            ['user_id' => $salma->id, 'department_id' => $rh->id]);

        $dossierFin = Folder::firstOrCreate(['name' => 'Finance', 'parent_id' => null],
            ['user_id' => $youssef->id, 'department_id' => $fin->id]);
        Folder::firstOrCreate(['name' => 'Factures fournisseurs', 'parent_id' => $dossierFin->id],
            ['user_id' => $youssef->id, 'department_id' => $fin->id]);

        foreach ([['urgent', '#DC2626'], ['à signer', '#2563EB'], ['2026', '#6B7280']] as [$name, $color]) {
            Tag::firstOrCreate(['name' => $name], ['color' => $color]);
        }
    }
}
