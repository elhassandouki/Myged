# MYGED — Intégration frontend ↔ backend ↔ base de données

Ce document décrit l'état de l'intégration : architecture, démarrage, endpoints de l'API,
organisation des fichiers et modifications apportées.

> **Base de données : aucun changement aux tables métier de la GED.** Une migration
> de compatibilité traite les anciens pivots Spatie qui contiennent encore `team_id`
> lorsque les équipes étaient activées sur une base locale.

---

## 1. Architecture

```
frontend/  React 19 + Vite (template TailAdmin)      http://127.0.0.1:3000
   │  fetch + cookies (credentials: "include"), en-tête X-XSRF-TOKEN
   ▼
backend/   Laravel 13 + Sanctum (SPA par cookie) + Spatie Permission   http://127.0.0.1:8000/api
   │  Eloquent (modèles, policies, scopes existants)
   ▼
MySQL      base GED (MLD docs/mld_ged.png)
```

- **Authentification** : `GET /sanctum/csrf-cookie` puis `POST /api/login` (session Laravel).
  Le client `frontend/src/services/api-client.ts` gère automatiquement le jeton CSRF
  (et rejoue une fois la requête en cas de 419) ; un 401 renvoie vers l'écran de connexion.
- **Droits** : `GET /api/me` renvoie rôles et permissions Spatie. Le front masque menus et
  boutons (`useCan`) ; **le backend reste l'autorité** (DocumentPolicy, Gate, `visibleTo`).
- **Fichiers** : stockés sur le disque privé `local` (`storage/app/private`), jamais exposés
  par URL ; téléchargement / aperçu via l'API. Avatars sur le disque `public`.

## 2. Démarrage

### Texte des documents (recherche) et OCR

Lors de l'ajout d'un document ou d'une nouvelle version, le backend
enregistre le texte extrait dans `documents.content_text` (texte de la version courante). Pour un PDF, Poppler extrait
d'abord le texte déjà présent; si le PDF est un scan, Poppler rend jusqu'à 10 pages en images
et Tesseract fait l'OCR. La recherche habituelle des documents inclut déjà ce champ.
L'extraction ne bloque pas l'enregistrement si un outil ou une langue manque; l'erreur est
inscrite dans les logs Laravel.

Word (`.docx`, `.doc`), Excel (`.xlsx`, `.xls`), PowerPoint (`.pptx`, `.ppt`), OpenDocument
(`.odt`, `.ods`, `.odp`), `.txt` et `.csv` sont lus directement en PHP, sans logiciel à
installer (`app/Support/OfficeTextExtractor.php`, extension PHP `zip` requise pour les
formats récents). Si un document bureautique ne contient presque pas de texte (scan collé
dans Word, par exemple), ses images sont passées à Tesseract (`OCR_MAX_OFFICE_IMAGES`,
10 par défaut). Pour les documents déposés avant : `php artisan myged:index-text`
(`--all` pour tout relire).

Sous Windows, installer Tesseract 5 et Poppler, puis ajouter les modèles `fra.traineddata`
et `ara.traineddata` au dossier `tessdata`. L'anglais (`eng`) est fourni avec Tesseract.
Valeurs par défaut du projet :

```dotenv
OCR_TESSERACT_BINARY='C:/Program Files/Tesseract-OCR/tesseract.exe'
OCR_TESSERACT_DATA_PATH='C:/Users/<user>/AppData/Local/Tesseract-OCR/tessdata'
OCR_PDFTOTEXT_BINARY='C:/path/to/poppler/Library/bin/pdftotext.exe'
OCR_PDFTOPPM_BINARY='C:/path/to/poppler/Library/bin/pdftoppm.exe'
OCR_TESSERACT_LANGUAGE=eng+fra+ara
OCR_TESSERACT_TIMEOUT=90
OCR_MAX_PDF_PAGES=10
OCR_MAX_OFFICE_IMAGES=10
```

Sur Linux, installer `tesseract-ocr`, `poppler-utils` et les paquets de langues voulus; les
binaires doivent être dans le `PATH`. Le chemin des modèles est facultatif si Tesseract les
trouve déjà.

### Backend

```bash
cd backend
composer install
cp .env.example .env          # si nécessaire, puis renseigner DB_* (MySQL)
php artisan key:generate      # si APP_KEY est vide
php artisan config:clear
php artisan migrate --seed    # base vide : structure + rôles/permissions + données de démo
php artisan storage:link      # avatars (disque public)
php artisan serve             # http://127.0.0.1:8000
```

Variables utiles dans `.env` (valeurs par défaut déjà correctes pour le développement) :

```
SANCTUM_STATEFUL_DOMAINS=127.0.0.1:3000,localhost:3000,127.0.0.1:8000,localhost:8000
CORS_ALLOWED_ORIGINS=http://127.0.0.1:3000,http://localhost:3000
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env          # VITE_API_URL=http://127.0.0.1:8000
npm run dev                   # http://127.0.0.1:3000
```

> Ouvrir le front sur **http://127.0.0.1:3000** (même hôte que l'API `127.0.0.1:8000`),
> sinon le cookie de session ne sera pas envoyé (`localhost` ≠ `127.0.0.1` pour le navigateur).

### Comptes de démonstration (mot de passe : `password`)

| E-mail | Rôle | Département |
|---|---|---|
| admin@ged.test | admin | Direction de l’ESTA |
| archiviste@ged.test | archiviste | Affaires administratives |
| salma@ged.test | employe | Affaires estudiantines |
| youssef@ged.test | employe | Finance et comptabilité |
| karim@ged.test | lecteur | Affaires estudiantines |

Les données de démonstration sont fictives (46 documents, 15 utilisateurs, partages,
demandes, journal…) : `php artisan myged:demo-data` remplace toutes les données par
ce jeu (voir la mise à jour du 23 décembre et le « Guide des données de démonstration »).

### Tests de l'API

```bash
cd backend
php artisan test --filter=GedApiTest
```

Les tests utilisent SQLite en mémoire (`phpunit.xml`) : la base MySQL n'est pas touchée.

## 3. Endpoints de l'API (`/api`, authentifiés sauf mention)

| Ressource | Méthodes | Contrôleur | Statut |
|---|---|---|---|
| `/login`, `/logout`, `/me` | POST, POST, GET | AuthController | existant |
| `/me` (profil, multipart), `/me/password` | POST, PUT | ProfileController | **ajouté** |
| `/dashboard` | GET | DashboardController | **ajouté** |
| `/lookups` (listes de référence) | GET | LookupController | **ajouté** |
| `/documents` | GET (filtres `q`, `status`, `category_id`, `folder_id`, `tag`, `trashed`), POST | DocumentController | existant |
| `/documents/{id}` | GET, PUT (+ `status` brouillon → actif), DELETE | DocumentController | existant (ajusté) |
| `/documents/{id}/download`, `/versions`, `/archive`, `/restore` | GET, POST, POST, POST | DocumentController | existant |
| `/documents/{id}/preview` | GET (aperçu en ligne, niveau « view ») | DocumentController | **ajouté** |
| `/documents/{id}/force` | DELETE (définitif, depuis la corbeille) | DocumentController | **ajouté** |
| `/document-versions` | GET | DocumentVersionController | **ajouté** |
| `/categories`, `/folders`, `/tags`, `/departments` | GET, POST, PUT, DELETE (+ `/folders/{id}/restore`) | CatalogController | existant |
| `/documents/{id}/shares`, `/shares/{id}` | POST, DELETE | ShareController | existant |
| `/shares` (GET, `scope=given\|received`), `/shares/{id}` (PUT), `/folders/{id}/shares` (POST) | | ShareController | **ajouté** |
| `/documents/{id}/links` | POST | ShareController | existant |
| `/share-links`, `/share-links/{id}` | GET, PUT, DELETE | ShareLinkController | **ajouté** |
| `/public/links/{token}` | GET (sans compte) | ShareController | existant |
| `/access-requests` (+ `/approve`, `/reject`) | GET, POST, DELETE | AccessRequestController | **ajouté** |
| `/favorites`, `/favorites/{documentId}` | GET, POST, DELETE | FavoriteController | **ajouté** |
| `/comments` | GET, POST, PUT, DELETE | CommentController | **ajouté** |
| `/activity-logs` | GET (lecture seule) | ActivityLogController | **ajouté** |
| `/notifications` (+ `/read`, `/read-all`) | GET, POST, DELETE | NotificationController | **ajouté** |
| `/users`, `/roles`, `/permissions` | GET, POST, PUT, DELETE | User/Role/PermissionController | **ajouté** |

Les nouveaux contrôleurs **réutilisent** l'existant : `Document::visibleTo()` et
`accessLevelFor()`, `DocumentPolicy`, `AccessRequest::approve()/reject()`,
`Share::active()/forRecipient()`, `ShareLink::isUsable()`, `ActivityLog::record()`.
Deux notifications « base de données » ont été ajoutées (`app/Notifications`) :
`DocumentShared` (prévue en commentaire dans ShareController) et `AccessRequestUpdated`.

## 4. Organisation du frontend

```
frontend/src/
├── features/                ← CODE DU PROJET (MYGED)
│   ├── auth/                connexion, AuthProvider, useCan, RequirePermission
│   ├── ged/
│   │   ├── api/types.ts     types des objets de l'API
│   │   ├── components/      formulaire générique, partage, badges, pagination…
│   │   ├── dashboard/       tableau de bord GED
│   │   ├── documents/       fiche document (versions, commentaires, partages, liens)
│   │   ├── hooks/           LookupsProvider / useLookups
│   │   ├── notifications/   cloche de l'en-tête
│   │   ├── organization/    départements, utilisateurs
│   │   ├── profile/         mon profil
│   │   ├── utils/           formatage, relations, avatar
│   │   ├── resource-data.ts définitions des ressources (champs, colonnes, filtres, droits)
│   │   ├── resource-api.ts  appels HTTP de chaque ressource
│   │   ├── resource-page.tsx page CRUD générique
│   │   ├── security-page.tsx rôles et permissions
│   │   ├── navigation.tsx   entrées de menu + permissions requises
│   │   └── routes.tsx       routes GED
│   └── i18n/                traductions du projet (en, ar, es, de) + fusion
├── services/api-client.ts   client HTTP (projet)
└── … (components/, pages/, icons/, i18n/, messages/, contexts/ …) ← TEMPLATE
```

### Fichiers du template modifiés (modifications minimales, commentées `MYGED`)

| Fichier | Modification |
|---|---|
| `src/App.tsx` | routes GED (`/` = tableau de bord GED, `/profile` = profil GED), `LookupsProvider` ; démos du template conservées (`/ecommerce`, `/template/profile`, …) |
| `src/components/layout/app-layout/sidebar/data.tsx` | menus fournis par `features/ged/navigation.tsx` |
| `src/components/layout/app-layout/sidebar/index.tsx` | filtrage des entrées selon les permissions |
| `src/components/layout/app-layout/header/index.tsx` | cloche GED + recherche de l'en-tête vers `/documents?q=` |
| `src/i18n/config.ts`, `src/i18n/types.ts` | fusion des traductions du projet (`features/i18n`) avec celles du template |
| `index.html`, `public/favicon.png`, `public/images/logo/*.svg` | logo officiel E-docyra (mêmes noms de fichiers, voir la mise à jour du 23 décembre) |
| `src/messages/*.json` | les clés du projet (`auth`, `organization`, `ged`, entrées GED du menu) ont été **déplacées** vers `src/features/i18n/*.json` ; le reste du fichier est inchangé |

Les composants du template (`components/ui/*`, `MetricCard`, ApexCharts, dropdowns…) sont
réutilisés tels quels ; aucun CSS, police ou bibliothèque du template n'a été modifié
(seules les images du logo ont été remplacées).

## 5. Corrections apportées (sans changer la structure de la base)

1. **`config/permission.php` : `teams` → `false`.** Le MLD et le SQL de démonstration n'ont
   pas de colonne `team_id` ; avec `teams = true`, Spatie ajoute `team_id` à toutes ses
   requêtes (erreur SQL dès la connexion). La migration
   `2026_12_08_000126_default_legacy_permission_team_ids` permet au seeder de fonctionner
   sur une ancienne base MySQL qui conserve ces colonnes, sans supprimer les données.
2. **Migrations en double** `2026_12_06_221907_add_two_factor_columns_to_users_table` et
   `2026_12_06_221908_create_personal_access_tokens_table` : gardes `hasColumns` / `hasTable`
   ajoutées (même principe que les migrations du 2026_12_05). Sans elles, `php artisan migrate`
   échouait (« colonne / table déjà existante »). Aucune colonne ni table n'est créée en plus.
3. **Listes déroulantes** : un employé n'avait pas le droit de lister catégories et tags
   (`categories.manage`, `tags.manage`) et ne pouvait donc pas classer ses documents →
   endpoint de lecture `/api/lookups`.
4. **Départements** : la liste est lisible avec `users.manage` **ou** `departments.manage`.
5. **Partages de dossier** : `DELETE /api/shares/{id}` plantait pour un partage de dossier
   (`$share->document` nul) → autorisation adaptée aux deux cibles.
6. **CORS** : en-tête `Content-Disposition` exposé (nom du fichier téléchargé).
7. **Front** : les pages Utilisateurs, Rôles, Permissions, Versions, Partages, Liens publics,
   Demandes d'accès, Favoris, Commentaires, Journal et Notifications utilisaient des données
   fictives dans `localStorage` ; elles lisent et écrivent désormais la base via l'API.
8. **Traductions** : les chaînes du projet en arabe (et quelques-unes en espagnol/allemand)
   étaient corrompues (`����`) dans les fichiers d'origine ; elles ont été retirées et
   s'affichent en anglais (langue de repli) en attendant une nouvelle traduction.

## 6. Limites connues

- La recherche plein texte (`MATCH … AGAINST`, MySQL) porte sur des **mots entiers**
  (« facture » trouve « facture », pas « fact »).
- Les images de démonstration du template sont inchangées ; le logo est celui
  d'E-docyra (`public/images/logo/*`).
- Le bouton « thème » du template a un `aria-label` erroné (« Toggle notifications ») :
  fichier du template laissé tel quel.

## Mise à jour du 16 décembre 2026

### Fonctions ajoutées ou corrigées
| Demande | Ce qui change |
| --- | --- |
| Bouton « Ajouter » de la page Documents partagés | Retiré : on partage depuis la fiche du document. |
| Lien public protégé | Le lien pointe vers la page du front `/l/{token}` (`FRONTEND_URL`), qui demande le mot de passe puis affiche ou télécharge le fichier. API : `GET /api/public/links/{token}/info`, `POST /api/public/links/{token}/open` (10 essais/min). L'ancienne adresse redirige. |
| Demande d'accès | Champ de recherche par référence ou titre (`GET /api/access-requests/documents?q=`). Un document confidentiel n'apparaît qu'avec sa référence exacte. |
| Réponses aux commentaires | `parent_id` sur `comments` (un niveau), notification `CommentReplied` à l'auteur. |
| Partage sans date | Choix explicite « Sans limite » / « Jusqu'à une date » (fin du jour choisi) ; la liste affiche « Illimité ». |
| « Fail to upload » sur certains PDF | Cause : limite PHP `upload_max_filesize` (2 Mo par défaut). Le front contrôle la taille réelle (`/api/lookups` → `upload.max_bytes`) avant l'envoi ; le serveur explique l'erreur. À régler dans php.ini : `upload_max_filesize = 20M`, `post_max_size = 25M`. Les nouvelles versions acceptent les mêmes formats que le premier dépôt (HTML refusé). |
| Étiquettes | Page de gestion retirée. Étiquettes par défaut (`tags.user_id` NULL) + étiquettes personnelles créées depuis le formulaire (`POST /api/my-tags`), visibles par leur seul créateur. Colonne Étiquettes dans la liste, filtre `tag_id`, recherche par nom d'étiquette. |
| Rôles des utilisateurs | Cartes de rôles + matrice « module × action » (droits des rôles grisés, droits directs cochables). |
| Lecture = Modification dans la liste | `GET /api/documents` renvoie `access_level` et `can` par document ; la liste n'affiche plus Modifier/Télécharger sans le droit réel. |

### Base de données
Deux ajouts, sans suppression : `comments.parent_id` et `tags.user_id` (nom unique par propriétaire). Les migrations en double `2026_12_08_000124` et `000125` sont neutralisées. Après mise à jour : `php artisan migrate`.

### Tests
`php artisan test --filter=GedApiTest` : 16 tests (6 nouveaux). Guide utilisateur : `docs/Guide parcours utilisateur ESEFA GED.pdf`.

## Mise à jour du 17 décembre 2026

| Demande | Ce qui change |
| --- | --- |
| Dates | Tous les champs de date ouvrent un calendrier (jour, mois en liste, année) : composant `features/ged/components/date-picker.tsx` (flatpickr, déjà fourni par le template). Une date de fin vaut jusqu'à la fin du jour choisi. |
| « Enregistrer » ne marchait pas (modifier un partage) | Le contrôle « document ou dossier, utilisateur ou service » tournait aussi en modification sur des champs masqués : il ne s'applique plus qu'à la création. |
| Choix du document (liens publics, favoris, commentaires, versions) | Champ de recherche au fil de la saisie (référence ou titre) au lieu d'une liste déroulante. |
| Étiquettes | Page Étiquettes rétablie (menu Administration) : elle gère les étiquettes globales. Une étiquette créée depuis le formulaire d'un document reste personnelle, même pour l'administrateur. |
| Niveau d'un partage | Liste Lecture / Téléchargement / Modification à côté de chaque nom dans « Partages internes » : plus besoin de supprimer puis recréer. |
| Partage multiple | Plusieurs personnes et services en une fois (un partage par destinataire). |
| Dossiers dans storage | Chaque dossier existe dans `storage/app/private/GED/<dossier>/<sous-dossier>` ; les fichiers y sont rangés sous « REF - vN - nom.ext ». Renommer ou déplacer un dossier, ou changer un document de dossier, déplace les fichiers. Service `app/Support/FolderStorage.php`. Pour ranger les fichiers déjà déposés : `php artisan ged:storage-sync`. |
| Menu du profil | « Paramètres du compte » retiré ; « Assistance » ouvre `/help` (guides, FAQ, rôles) ; « À propos » ouvre `/about` (coordonnées de démonstration à remplacer dans `features/ged/help/help-content.ts`). |

Tests : `php artisan test --filter=GedApiTest` → 17 tests.

## Mise à jour du 19 décembre 2026 — nouveau tableau de bord

| Demande | Ce qui change |
| --- | --- |
| Période et comparaison | Sélecteur « Aujourd'hui / Cette semaine / Ce mois-ci / Cette année ». Chaque période est comparée à la précédente (hier, semaine dernière, mois dernier, année dernière), avec les dates écrites sous le titre et dans la légende de la courbe. Les évolutions des indicateurs comparent la même durée écoulée (ex. lundi → samedi 15 h des deux semaines). |
| Indicateurs | Documents accessibles, Dépôts, **Espace de stockage** (à la place de Téléchargements), Demandes en attente. |
| Téléchargements | Widget dédié : total de la période et évolution, nombre d'utilisateurs et moyenne par utilisateur, barres par heure / jour / mois, les 3 documents les plus téléchargés. |
| Nouveaux widgets | Activité des dépôts (courbe comparée), Jours les plus actifs, Documents bien classés (jauge, objectif `MYGED_CLASSIFICATION_TARGET`, 80 % par défaut), Documents les plus consultés. Confidentialité, Statut, Accès rapides, Documents récents et Activité récente sont redessinés. |
| Fluidité | Changement de période : la courbe, les barres, la jauge et les chiffres passent en douceur à leurs nouvelles valeurs (désactivé si « réduire les animations » est activé dans le système). |
| Personnalisation | Bouton « Personnaliser » (ou crayon au survol d'un widget) : glisser-déposer des widgets (souris, doigt ou clavier : poignée puis flèches), largeur 1/4 à pleine largeur, croix pour retirer, « Ajouter un widget » en bas (seuls les widgets absents sont proposés), Annuler / Réinitialiser / Enregistrer. Les lignes restent toujours complètes : les widgets d'une ligne incomplète sont élargis. La disposition est enregistrée par utilisateur dans le navigateur (`localStorage`), sans modifier la base. |
| Export | « Exporter » → Données (CSV, s'ouvre dans Excel) ou Imprimer / PDF (seul le tableau de bord est imprimé). |
| Corbeille | `/documents?trash=1` ouvre directement la corbeille (lien de l'accès rapide). |

API : `GET /api/dashboard?period=day|week|month|year` (semaine par défaut). Les champs existants sont conservés ; s'ajoutent `period`, `kpis`, `uploads_series`, `downloads_series`, `top_downloads`, `top_documents`, `weekday_activity`, `classification`. Les statistiques d'activité viennent du journal (`document.viewed`, `document.previewed`, `document.downloaded`) et ne portent que sur les documents visibles par l'utilisateur.

Fichiers frontend : `features/ged/dashboard/` (`index.tsx`, `widgets.tsx`, `charts.tsx`, `dashboard-grid.tsx`, `layout.ts`, `period.ts`, `export.ts`, `dashboard.css`). Aucune dépendance npm ajoutée, aucune modification de la base.

Tests : `php artisan test --filter=GedApiTest` → 18 tests.

## Mise à jour du 19 décembre 2026 — sauvegardes

| Élément | Ce qui change |
| --- | --- |
| Sauvegarde | spatie/laravel-backup : chaque jour à 22 h (`MYGED_BACKUP_TIME`), archive zip de la base (mysqldump) et des fichiers (`storage/app/private` et `public`), sans mot de passe. |
| Destinations | Serveur (`storage/app/backups`) et Google Drive (adaptateur `jeffersongoncalves/flysystem-google-drive`, actif dès que `GOOGLE_DRIVE_CLIENT_ID`, `_SECRET` et `_REFRESH_TOKEN` sont renseignés). Si Drive échoue, la copie locale est gardée. |
| Conservation | 7 jours complets, puis 1/jour 16 jours, 1/semaine 8 semaines, 1/mois 4 mois, 1/an 2 ans ; 5 Go max par destination. |
| Page Administration › Sauvegardes | Administrateur uniquement : état de chaque destination, archives téléchargeables, « Sauvegarder maintenant » (démarré dans la minute par le planificateur), historique, aide pour relier Google Drive. |
| Alertes | Échec, sauvegarde trop ancienne ou nettoyage échoué → journal d'activité (`backup.*`) et notification aux administrateurs. Contrôle chaque matin à 8 h. |
| Code | `config/backup.php`, `app/Providers/GedBackupServiceProvider.php`, `app/Console/Commands/RunGedBackup.php` (`php artisan myged:backup`), `app/Support/BackupState.php`, `app/Support/BackupOverview.php`, `app/Http/Controllers/Api/BackupController.php`, `app/Notifications/BackupProblem.php`, planification dans `routes/console.php` ; front `features/ged/backups/backups-page.tsx`. Aucune table ajoutée. |

API : `GET /api/backups`, `POST /api/backups/run`, `GET /api/backups/download?disk=&path=` (administrateur).

À faire une fois : `composer require spatie/laravel-backup jeffersongoncalves/flysystem-google-drive`, activer `extension=zip`, renseigner `DB_DUMP_BINARY_PATH` si besoin, créer la tâche planifiée « php artisan schedule:run » chaque minute, puis relier Google Drive. Guide complet : `docs/SAUVEGARDE.md`.

Tests : `php artisan test --filter=GedApiTest` → 19 tests (le test des sauvegardes demande les paquets installés).

## Mise à jour du 23 décembre 2026 — E-docyra, connexion, calendrier, texte des documents

| Élément | Ce qui change |
| --- | --- |
| Nom et logo | La plateforme s'appelle **E-docyra**. Logo officiel dans `public/images/logo/` (`logo.svg` fond clair, `logo-dark.svg` fond sombre, `logo-icon.svg` barre repliée, `auth-logo.svg`, `symbol*.svg`), favicon (`favicon.svg`, `favicon.png`, `apple-touch-icon.png`), titre de l'onglet. Composant React : `src/features/brand/edocyra-logo.tsx`. |
| Page de connexion | `src/features/auth/sign-in/*` refaite d'après la maquette validée : panneau en dégradé, formulaire, « Mot de passe oublié ? » (affiche la marche à suivre : l'administrateur définit un nouveau mot de passe dans Administration › Utilisateurs), connexion rapide par rôle (remplit e-mail et mot de passe). La connexion rapide s'affiche avec `npm run dev` ; en production seulement si `VITE_DEMO_LOGIN=true`. Choix de la langue conservé. |
| Calendrier | `src/features/ged/components/date-picker.tsx` : calendrier Base UI (Popover) à la place de flatpickr. Corrige le bug : un clic dans le calendrier fermait la fenêtre du formulaire. Saisie au clavier avec « / » automatiques, listes mois/année, « Aujourd'hui », navigation au clavier, arabe de droite à gauche. Mêmes propriétés qu'avant : aucun formulaire à modifier. |
| Texte des documents | Word, Excel, PowerPoint, OpenDocument (récents et 97-2003), `.txt`, `.csv` indexés pour la recherche (voir « Texte des documents (recherche) et OCR »). Commande `php artisan myged:index-text`. |
| Migrations | Les copies `2026_12_19_215138/215139` et `2026_12_20_172715/172716` (republiées par `vendor:publish`) sont sans effet si les colonnes ou la table existent déjà. |

Tests : `php artisan test --filter=GedApiTest` → 20 tests (nouveau : recherche dans un fichier Word puis Excel, commande de réindexation).

## Mise à jour du 23 décembre 2026 — données de démonstration, mot de passe oublié

| Élément | Ce qui change |
| --- | --- |
| Données de démonstration | Jeu fictif pour présenter chaque fonctionnalité : 12 services, 15 utilisateurs, 27 dossiers, 19 catégories, 12 étiquettes, 46 documents avec 55 vrais fichiers (PDF, Word, Excel, PowerPoint, scans, CSV, texte), 9 partages, 5 liens publics à adresse fixe, 5 demandes d'accès, 12 commentaires, favoris, 23 notifications, environ 2 500 entrées de journal. Les dates récentes sont calculées au chargement. Source : `database/seeders/demo/demo-data.json` et `database/seeders/demo/files/`, chargés par `DemoSeeder.php`. |
| Commande | `php artisan myged:demo-data` (confirmation, ou `--force`) vide les données, les fichiers GED et les utilisateurs hors démonstration, puis recharge le jeu. Rôles, permissions et comptes de présentation (mot de passe `password`) conservés. Aucune table modifiée. `php artisan migrate:fresh --seed` donne le même résultat sur une base neuve. |
| Mot de passe oublié | Page `/forgot-password` (même charte que la connexion) : e-mail → code → nouveau mot de passe → retour à la connexion. API sans connexion : `POST /api/password/forgot`, `/api/password/verify`, `/api/password/reset` (10 requêtes/min, 5 essais par code). Code haché dans la table Laravel existante `password_reset_tokens`, e-mail `PasswordResetCode`. Code de démonstration `0000` hors production (`PASSWORD_RESET_DEMO_CODE`, vide = vrai code à 6 chiffres), validité `PASSWORD_RESET_EXPIRES_MINUTES` (15). |
| Langues | Français, arabe et anglais seulement (`src/i18n/routing.ts`, `src/i18n/languages.ts`). Les fichiers `es.json` et `de.json` ne sont plus utilisés et peuvent être supprimés. |
| Envoi de fichiers | Composant `features/ged/components/upload-field.tsx` : icône d'envoi, clic ou glisser-déposer, nom et taille du fichier choisi. Utilisé pour le dépôt d'un document, la nouvelle version et la photo de profil. |
| Sauvegardes | La phrase sur `backend/.env` et `config/backup.php` n'est plus affichée. |

Tests : `php artisan test --filter=GedApiTest` → 23 tests (mot de passe oublié avec le code de démonstration et avec un vrai code, chargement des données de démonstration).

**Établissement** : la démonstration est présentée pour l’ESTA, École supérieure de technologie d’Agadir (Université Ibn Zohr). Les données suivent ses cinq départements (GBI, GE, GI, TCC, TM) et ses filières DUT et Bachelor ; les personnes, documents, montants et chiffres sont fictifs (pied de page « Document fictif » sur chaque fichier). La page « À propos » affiche les coordonnées publiques de l’école (à vérifier auprès d’elle). Les catégories ont des codes `ESTA-…`. Les sauvegardes s'appellent désormais « E-docyra - Sauvegardes » et la tâche Windows « E-docyra - planificateur » (le script d'installation retire l'ancienne tâche).

## Mise à jour du 24 décembre 2026 — version 2

| Élément | Ce qui change |
| --- | --- |
| Connexion | Les textes « ou connexion rapide (démonstration) » et « Cliquez sur un rôle… » sont retirés ; les boutons de rôle restent. |
| Menus | « User Profile » retiré du menu (le profil reste dans le menu de l'avatar). Page « Autorisations » retirée du menu et des routes ; les droits se règlent toujours dans Rôles et Utilisateurs (API `/api/permissions` conservée). |
| Durée de conservation | Retirée de toute la plateforme : formulaire et liste des catégories, fiche document, API (`retention_months` et `retention_until` ne sont plus acceptés, calculés ni envoyés), données de démonstration. Les colonnes restent dans la base (structure inchangée) mais ne sont plus utilisées. |
| Versions et commentaires | Le filtre « Tous les documents » est remplacé par : tri (plus récents, plus anciens, A → Z, Z → A selon le titre), période (aujourd'hui, 7 jours, 30 jours, 12 mois), type de fichier (PDF, Word, Excel/CSV, PowerPoint, image, texte), catégorie (sous-catégories comprises) et utilisateur (ordre alphabétique). API : `GET /api/document-versions` et `GET /api/comments` acceptent `sort`, `period`, `file_type`, `category_id`, `user_id` (`app/Support/ListFilters.php`). |
| Sauvegardes | Sous Windows, les fichiers étaient rangés dans l'archive sous leur chemin complet « C:\… », invisible dans l'Explorateur (on ne voyait que la base). `config/backup.php` construit maintenant les chemins avec le séparateur du système : l'archive contient `db-dumps/`, `private/GED/<dossier>/…` et `public/avatars/…`. |
| À propos | « (projet MYGED) », la ligne « Hébergement » et la note sur les coordonnées sont retirés ; logo de l'ESTA à côté du nom (`public/images/esta/logo-esta.jpg`). FAQ : « J'ai oublié mon mot de passe » explique la page « Mot de passe oublié ? ». |
| Documents de démonstration | Refaits sur le même modèle : police Times New Roman, en-tête avec le logo de l'ESTA (service émetteur, lieu et date), tableaux simples à filet noir, pied de page « Document fictif ». Factures et devis : en-tête du fournisseur fictif, l'école en client avec son logo. Word, PowerPoint et Excel portent aussi le logo ; auteur = propriétaire fictif du document. |

Tests : `php artisan test --filter=GedApiTest` → 26 tests (tri et filtres des versions et commentaires, conservation retirée, chemins de l'archive de sauvegarde).

## Mise à jour du 24 décembre 2026 — version 3

| Élément | Ce qui change |
| --- | --- |
| Filtres de la page Documents | Étiquettes à choix multiple (« toutes ces étiquettes » ou « au moins une »), type de fichier de la version courante (PDF, Word, Excel/CSV, PowerPoint, image, texte), date de dépôt (aujourd'hui, 7 jours, 30 jours, 12 mois ou période personnalisée avec deux calendriers). API `GET /api/documents` : `tag_ids=3,7`, `tag_match=any`, `file_type`, `period`, `date_from`, `date_to` (AAAA-MM-JJ). La période personnalisée existe aussi dans Versions et Commentaires. Composant `features/ged/components/multi-select-filter.tsx`. |
| E-mails | Nouveau modèle E-docyra (`resources/views/mail/edocyra.blade.php` + version texte) : logo, « Agadir, le … », trait bleu, « Objet : … », pied de page « E-docyra · www.e-docyra.com », bande dégradée. Utilisé pour le code de réinitialisation et les comptes rendus de sauvegarde (`App\Support\EdocyraMail`). Ville et site : `MYGED_MAIL_CITY`, `MYGED_MAIL_WEBSITE`. |
| Compte rendu de sauvegarde | À la fin de chaque sauvegarde, e-mail aux administrateurs actifs (statut, déclencheur, durée, destinations, taille, erreur, bouton vers la page Sauvegardes) : `App\Notifications\BackupCompleted`, envoyé par `myged:backup`. Les adresses `.test` sont ignorées ; `MYGED_BACKUP_MAIL_TO` ajoute des destinataires ; `MYGED_BACKUP_MAIL=false` désactive l'envoi. L'envoi réel demande `MAIL_*` dans `.env` (docs/SAUVEGARDE.md, section 5). |
| Limite d'espace des sauvegardes | 5 120 Mo par destination (exactement 5 Go) au lieu de 5 000 Mo, que la page affichait « 4,9 GB ». Réglage `BACKUP_MAX_STORAGE_MB`. |

Tests : `php artisan test --filter=GedApiTest` → 28 tests (filtres de la page Documents, e-mail de réinitialisation, e-mails de sauvegarde).

## Mise à jour du 25 décembre 2026 — nettoyage du kit Laravel et des pages de démonstration

| Élément | Ce qui change |
| --- | --- |
| Kit Laravel (backend) | Retirés : application Inertia (`resources/js`, `resources/css`, `app.blade.php`), routes web et réglages (`routes/settings.php`, contrôleurs et requêtes `Settings`), Fortify (inscription `/register`, connexion web `/login`, double authentification, passkeys, `FortifyServiceProvider`, `app/Actions/Fortify`), middlewares Inertia, commande `install:features`, Docker et Sail, outils JavaScript du kit (`package.json`, `vite.config.ts`…), tests hérités du kit. La connexion passe uniquement par `POST /api/login`. |
| Routes web | `routes/web.php` ne contient plus que `/`, qui renvoie vers le frontend (la route publique `/test-mail` est supprimée). Un visiteur non connecté est envoyé vers `/signin` du frontend ; l'API répond 401 en JSON. Tant que le paquet Fortify est installé, `AppServiceProvider` empêche le chargement de ses routes. |
| Paquets Composer | `inertiajs/inertia-laravel`, `laravel/fortify`, `laravel/wayfinder`, `laravel/chisel` et `laravel/sail` sont retirés par le script `nettoyage-kit-et-demo.bat`. Les migrations (passkeys, double authentification) restent : structure de la base inchangée. |
| Pages de démonstration (frontend) | Les 14 pages TailAdmin (`/ecommerce`, `/calendar`, `/buttons`…) et leurs fichiers sont retirés ; ces adresses affichent la page 404. Images et carte de ces pages retirées de `public/`. Seule la page 404 est conservée, traduite et au nom d'E-docyra. Application compilée : 2,1 Mo au lieu de 3,0 Mo (610 Ko compressé au lieu de 886 Ko). |
| Langues | Fichiers allemand et espagnol supprimés (`src/messages`, `src/features/i18n`, drapeaux). Traductions complétées : 64 textes ajoutés en arabe (droits des comptes, partages, liens publics, page 404), 13 en anglais (menus, en-tête, page 404). |

Tests : `php artisan test` → 30 tests, tous liés à l'API de la GED (les tests du kit sont retirés).

## Mise à jour du 25 décembre 2026 — chargement des pages à la demande (React.lazy)

| Élément | Ce qui change |
| --- | --- |
| Pages | Chaque page est un fichier JavaScript séparé, téléchargé à sa première ouverture (`React.lazy`) : routes de la GED (`features/ged/routes.tsx`), connexion, mot de passe oublié, lien public, page 404 et mise en page (menu, en-tête) dans `App.tsx`. Pendant le téléchargement, « Chargement… » s'affiche à la place du contenu ; le menu et l'en-tête restent visibles (`components/shared/page-loader.tsx`). |
| Graphiques | La courbe des dépôts (ApexCharts, la moitié du poids de l'application) est dans `features/ged/dashboard/uploads-chart.tsx`, chargée à part : les chiffres du tableau de bord s'affichent sans l'attendre. |
| Mise à jour du site | Après un nouveau `npm run build`, les anciens fichiers n'existent plus : si un téléchargement échoue, la page se recharge une fois d'elle-même (`utils/lazy-with-reload.ts`). |
| Poids mesuré (build de production) | Page de connexion : 603 Ko (191 Ko compressé) au lieu de 2,1 Mo (610 Ko compressé). Après connexion, le tableau de bord ajoute 1,3 Mo dont 986 Ko de graphiques ; une page comme Documents ajoute 94 Ko. |
| Traductions | « Dashboard » dans le menu et « Home » dans le fil d'Ariane apparaissaient en anglais en français et en arabe : « Tableau de bord » / « لوحة القيادة », « Accueil » / « الرئيسية ». |

## Mise à jour du 25 décembre 2026 — tableau de bord : période personnalisée et PDF E-docyra

| Élément | Ce qui change |
| --- | --- |
| Période personnalisée | Nouvel onglet « Personnalisée » à côté de Aujourd'hui / Semaine / Mois / Année : deux calendriers « Du » et « Au » (pré-remplis avec la période affichée, mémorisés sur le navigateur). Comparaison avec la période de même durée juste avant. Graphique par heure (un seul jour), par jour (jusqu'à 92 jours) ou par mois au-delà. API : `GET /api/dashboard?period=custom&date_from=AAAA-MM-JJ&date_to=AAAA-MM-JJ` (dates inversées remises dans l'ordre, date future ramenée à aujourd'hui, 10 ans au plus ; dates invalides → semaine en cours). La réponse indique `period.unit` (`hour`, `day`, `month`) et `period.days`. L'export CSV suit la période choisie. |
| PDF (« Exporter › PDF ») | Même dessin que les e-mails : en haut le logo E-docyra, « Agadir, le … » et le court trait bleu ; « Objet : rapport du tableau de bord — période (dates) » puis la période comparée ; en bas « E-docyra », le site et la bande dégradée. En-tête et pied de page se répètent sur chaque page ; rapport centré sur une page A4 portrait, widgets sur deux colonnes, sans coupure au milieu d'un widget, imprimé en clair même en mode sombre (`features/ged/dashboard/report-frame.tsx`, `dashboard.css`). Ville, site et date viennent de l'API (`report.city`, `report.website`, `report.date` : réglages `MYGED_MAIL_CITY` et `MYGED_MAIL_WEBSITE`). |
| Arabe | « لوحة التحكم » remplace « لوحة القيادة » (menu et page 404). |

Tests : `php artisan test` → 31 tests (période personnalisée : bornes, comparaison, regroupement par jour, par mois et par heure, dates invalides).

## Mise à jour du 25 décembre 2026 — code de réinitialisation aléatoire

| Élément | Ce qui change |
| --- | --- |
| Mot de passe oublié | Le code fixe « 0000 » est supprimé. Chaque demande tire au hasard un code de 5 chiffres (`random_int`, de 00000 à 99999), envoyé par e-mail et gardé haché ; une nouvelle demande remplace l'ancien code. Toujours valable 15 minutes (`PASSWORD_RESET_EXPIRES_MINUTES`) et 5 essais au plus. Un code qui n'a pas 5 chiffres est refusé avec « Le code contient 5 chiffres. » sans compter d'essai. |
| Réglages | `PASSWORD_RESET_DEMO_CODE` n'existe plus et n'a plus d'effet (la ligne peut être retirée de `.env`). Sans serveur d'e-mail (`MAIL_MAILER=log`), l'e-mail et son code sont écrits dans `storage/logs/laravel.log`. |
| Page et aide | Page « Mot de passe oublié » : champ à 5 chiffres, plus de message « Mode démonstration ». Réponse de la FAQ mise à jour. |

Tests : `php artisan test` → 31 tests (code à 5 chiffres, codes différents d'une demande à l'autre, seul le dernier valable, format refusé, limite d'essais).
