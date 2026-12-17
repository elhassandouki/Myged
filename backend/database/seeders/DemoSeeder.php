<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Department;
use App\Models\Folder;
use App\Models\Tag;
use App\Models\User;
use Illuminate\Database\Seeder;

/** Données de démonstration adaptées à l'ESEFA — les comptes restent fictifs. */
class DemoSeeder extends Seeder
{
    public function run(): void
    {
        $services = [
            'DIR' => [
                'Direction de l’ESEFA',
                'Direction : Abderrahmane AMSIDDER. Direction adjointe : El Mokhtar HILALI (recherche scientifique et coopération) et Ettayeb EL BOUHALI (affaires pédagogiques). Secrétaire général : Rachid WAHMAN.',
            ],
            'DAA' => [
                'Affaires administratives',
                'Service des affaires administratives — Naoual SOLTANI.',
            ],
            'DAE' => [
                'Affaires estudiantines',
                'Service des affaires estudiantines — Fadwa LRHARCHI, Abdellah AMERKASS, Hassan DOUKI et Khadija BAKKACH.',
            ],
            'FIN' => [
                'Finance et comptabilité',
                'Service de la finance et de la comptabilité — Saida AIT-BOUHOUCH et Sara OUCHEN.',
            ],
            'SEC' => [
                'Secrétariat de direction',
                'Secrétariat de direction — Bouchra MAKEA et Yassmine DANI.',
            ],
            'INFO' => [
                'Informatique',
                'Ingénierie informatique — Mohamed ELBABE.',
            ],
            'LOG' => [
                'Exploitation logistique',
                'Exploitation logistique — EL Mehdi CHABBOUBAT.',
            ],
            'CHIM' => ['Chimie', 'Département de chimie — EL Mokhtar LAADIMI.'],
            'ANG' => ['Anglais', 'Département d’anglais — Ibtissam BERNAN.'],
            'DESIGN' => ['Design digital', 'Design digital — Mohamed ISSKESSIOUI.'],
            'ECOG' => [
                'Économie et gestion',
                'Département d’économie et gestion — Amina OULBOUB et Salma ID LAASRI.',
            ],
        ];

        $departments = [];
        foreach ($services as $code => [$name, $description]) {
            $departments[$code] = Department::updateOrCreate(
                ['code' => $code],
                ['name' => $name, 'description' => $description],
            );
        }

        // Renommer les trois anciens services de démonstration sans supprimer les
        // départements auxquels des documents historiques peuvent encore référer.
        Department::where('code', 'DG')->update([
            'name' => 'Ancienne direction (données historiques)',
            'code' => 'DIR-OLD',
        ]);
        Department::where('code', 'RH')->update([
            'name' => 'Ancien service RH (données historiques)',
            'code' => 'RH-OLD',
        ]);

        // Faire évoluer les catégories de la démo précédente tout en gardant
        // leurs identifiants, afin que les documents déjà classés restent liés.
        foreach ([
            'ADM' => ['ESEFA', 'ESEFA'],
            'ADM-CTR' => ['ESEF-ADM', 'Affaires administratives'],
            'FIN' => ['ESEF-FIN', 'Finance et comptabilité'],
            'FIN-FAC' => ['ESEF-DEP', 'Dépenses et factures'],
            'RH-DOS' => ['ESEF-PER', 'Dossiers du personnel'],
        ] as $oldCode => [$newCode, $newName]) {
            Category::where('code', $oldCode)->update(['code' => $newCode, 'name' => $newName]);
        }

        $accounts = [
            ['admin@ged.test', 'Administrateur ESEFA GED', $departments['DIR'], 'admin'],
            ['archiviste@ged.test', 'Archiviste ESEFA', $departments['DAA'], 'archiviste'],
            ['salma@ged.test', 'Agent affaires estudiantines', $departments['DAE'], 'employe'],
            ['youssef@ged.test', 'Agent finance ESEFA', $departments['FIN'], 'employe'],
            ['karim@ged.test', 'Lecteur ESEFA', $departments['DAE'], 'lecteur'],
        ];

        $users = [];
        foreach ($accounts as [$email, $name, $department, $role]) {
            $users[$email] = User::updateOrCreate(
                ['email' => $email],
                [
                    'name' => $name,
                    'password' => 'password',
                    'department_id' => $department->id,
                    'is_active' => true,
                ],
            );
            $users[$email]->syncRoles([$role]);
        }

        // Plan de classement de l'école : services, parcours étudiants,
        // gestion administrative et financière, puis conservation.
        $categories = [];
        $categoryRows = [
            ['ESEFA', 'ESEFA', null, 'Plan de classement de l’École Supérieure de l’Éducation et de la Formation d’Agadir.', null],
            ['ESEF-ADM', 'Affaires administratives', 'ESEFA', 'Courrier, décisions et dossiers administratifs de l’école.', null],
            ['ESEF-COR', 'Courrier et correspondance', 'ESEF-ADM', 'Courrier entrant et sortant, notes et correspondance officielle.', null],
            ['ESEF-PER', 'Dossiers du personnel', 'ESEF-ADM', 'Dossiers administratifs des personnels de l’établissement.', null],
            ['ESEF-ETU', 'Affaires estudiantines', 'ESEFA', 'Dossiers et démarches administratives des étudiants.', null],
            ['ESEF-INS', 'Inscriptions et réinscriptions', 'ESEF-ETU', 'Pièces et dossiers d’inscription administrative.', null],
            ['ESEF-ATT', 'Attestations et certificats', 'ESEF-ETU', 'Demandes et copies des attestations de scolarité et certificats.', null],
            ['ESEF-NOT', 'Notes et résultats', 'ESEF-ETU', 'Relevés de notes, résultats et procès-verbaux pédagogiques.', null],
            ['ESEF-DIP', 'Diplômes et retraits', 'ESEF-ETU', 'Préparation, délivrance et retrait des diplômes.', null],
            ['ESEF-FIN', 'Finance et comptabilité', 'ESEFA', 'Pièces comptables et opérations financières de l’établissement.', null],
            ['ESEF-DEP', 'Dépenses et engagements', 'ESEF-FIN', 'Bons de commande, engagements, factures et justificatifs.', null],
            ['ESEF-REC', 'Recettes et paiements', 'ESEF-FIN', 'Quittances et justificatifs de recettes ou de paiement.', null],
            ['ESEF-DIR', 'Direction et gouvernance', 'ESEFA', 'Décisions, conventions, réunions et dossiers de gouvernance.', null],
            ['ESEF-PV', 'Réunions et procès-verbaux', 'ESEF-DIR', 'Ordres du jour, comptes rendus et procès-verbaux.', null],
            ['ESEF-LOG', 'Logistique et équipements', 'ESEFA', 'Inventaires, maintenance et demandes de matériel.', null],
            ['ESEF-IT', 'Informatique et services numériques', 'ESEFA', 'Support, équipements informatiques et dossiers numériques.', null],
            ['ESEF-PED', 'Départements pédagogiques', 'ESEFA', 'Documents des départements de chimie, anglais, économie et gestion, et design digital.', null],
        ];

        foreach ($categoryRows as [$code, $name, $parentCode, $description, $retention]) {
            $parentId = $parentCode ? ($categories[$parentCode]->id ?? Category::where('code', $parentCode)->value('id')) : null;
            $categories[$code] = Category::updateOrCreate(
                ['code' => $code],
                [
                    'parent_id' => $parentId,
                    'name' => $name,
                    'description' => $description,
                    'retention_months' => $retention,
                ],
            );
        }

        // Arborescence initiale : les agents déposent les pièces dans le service
        // concerné et le dossier étudiant (ou administratif) correspondant.
        $archiveur = $users['archiviste@ged.test'];
        $studentAgent = $users['salma@ged.test'];
        $financeAgent = $users['youssef@ged.test'];
        $roots = [
            'ESEFA' => [$departments['DIR'], $archiveur],
            'Affaires administratives' => [$departments['DAA'], $archiveur],
            'Affaires estudiantines' => [$departments['DAE'], $studentAgent],
            'Finance et comptabilité' => [$departments['FIN'], $financeAgent],
            'Départements pédagogiques' => [$departments['ECOG'], $archiveur],
            'Logistique et équipements' => [$departments['LOG'], $archiveur],
            'Informatique et services numériques' => [$departments['INFO'], $archiveur],
        ];

        foreach ($roots as $name => [$department, $owner]) {
            $legacyName = match ($name) {
                'Affaires estudiantines' => 'Ressources humaines',
                'Finance et comptabilité' => 'Finance',
                default => null,
            };
            if ($legacyName) {
                Folder::whereNull('parent_id')->where('name', $legacyName)->limit(1)->update([
                    'name' => $name,
                    'department_id' => $department->id,
                    'user_id' => $owner->id,
                    'description' => 'Dossiers du service '.$name.'.',
                ]);
            }
            Folder::updateOrCreate(
                ['name' => $name, 'parent_id' => null],
                [
                    'user_id' => $owner->id,
                    'department_id' => $department->id,
                    'description' => 'Dossiers du service '.$name.'.',
                ],
            );
        }

        $studentRootId = Folder::whereNull('parent_id')->where('name', 'Affaires estudiantines')->value('id');
        if ($studentRootId) {
            Folder::where('parent_id', $studentRootId)->where('name', 'Contrats 2026')
                ->update(['name' => 'Inscriptions et réinscriptions']);
        }
        $financeRootId = Folder::whereNull('parent_id')->where('name', 'Finance et comptabilité')->value('id');
        if ($financeRootId) {
            Folder::where('parent_id', $financeRootId)->where('name', 'Factures fournisseurs')
                ->update(['name' => 'Dépenses, commandes et factures']);
        }

        $folderDefinitions = [
            ['Affaires estudiantines', 'Inscriptions et réinscriptions', $departments['DAE'], $studentAgent],
            ['Affaires estudiantines', 'Attestations et certificats', $departments['DAE'], $studentAgent],
            ['Affaires estudiantines', 'Notes, résultats et diplômes', $departments['DAE'], $studentAgent],
            ['Affaires administratives', 'Courrier et correspondance', $departments['DAA'], $archiveur],
            ['Affaires administratives', 'Dossiers du personnel', $departments['DAA'], $archiveur],
            ['Finance et comptabilité', 'Dépenses, commandes et factures', $departments['FIN'], $financeAgent],
            ['Finance et comptabilité', 'Recettes et justificatifs de paiement', $departments['FIN'], $financeAgent],
            ['ESEFA', 'Décisions et procès-verbaux', $departments['DIR'], $archiveur],
            ['Départements pédagogiques', 'Chimie', $departments['CHIM'], $archiveur],
            ['Départements pédagogiques', 'Anglais', $departments['ANG'], $archiveur],
            ['Départements pédagogiques', 'Économie et gestion', $departments['ECOG'], $archiveur],
            ['Départements pédagogiques', 'Design digital', $departments['DESIGN'], $archiveur],
            ['Logistique et équipements', 'Inventaire et maintenance', $departments['LOG'], $archiveur],
            ['Informatique et services numériques', 'Support et équipements informatiques', $departments['INFO'], $archiveur],
        ];

        foreach ($folderDefinitions as [$parentName, $name, $department, $owner]) {
            $parentId = Folder::whereNull('parent_id')->where('name', $parentName)->value('id');
            if (! $parentId) continue;
            Folder::updateOrCreate(
                ['name' => $name, 'parent_id' => $parentId],
                [
                    'user_id' => $owner->id,
                    'department_id' => $department->id,
                    'description' => 'Dossier de classement du service '.$department->name.'.',
                ],
            );
        }

        foreach ([
            'urgent' => ['À traiter', '#DC2626'],
            'à signer' => ['À valider', '#2563EB'],
            '2026' => ['Année universitaire 2026-2027', '#D97706'],
        ] as $oldName => [$newName, $color]) {
            // Comparaison exacte faite en PHP (portable MySQL / SQLite, sensible à la casse)
            Tag::whereNull('user_id')->get()
                ->filter(fn (Tag $tag) => $tag->name === (string) $oldName)
                ->each(fn (Tag $tag) => $tag->update(['name' => $newName, 'color' => $color]));
        }

        foreach ([
            ['À traiter', '#DC2626'],
            ['Dossier étudiant', '#2563EB'],
            ['Confidentiel', '#7C3AED'],
            ['À archiver', '#6B7280'],
            ['Finance', '#059669'],
            ['Année universitaire 2026-2027', '#D97706'],
        ] as [$name, $color]) {
            Tag::updateOrCreate(['name' => $name, 'user_id' => null], ['color' => $color]);
        }
    }
}
