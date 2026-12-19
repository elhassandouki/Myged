# Sauvegardes — ESEFA GED

Les sauvegardes utilisent **spatie/laravel-backup**. Chaque soir à **22 h**, la plateforme crée
une archive zip qui contient :

- la **base de données** (export `mysqldump`) ;
- les **fichiers déposés** (`storage/app/private`, dont `GED/`) et les avatars (`storage/app/public`).

L'archive est copiée **sur le serveur** (`backend/storage/app/backups/ESEFA GED - Sauvegardes/`)
et, une fois les identifiants renseignés, **sur Google Drive** (dossier « ESEFA GED - Sauvegardes »).
Les archives **n'ont pas de mot de passe** (choix du projet) : elles contiennent tous les documents,
y compris confidentiels. Gardez le Drive et le serveur bien protégés.

La page **Administration › Sauvegardes** (administrateur) affiche l'état de chaque destination,
les archives (téléchargeables), l'historique et le bouton **« Sauvegarder maintenant »**.

---

## 1. Installation (une seule fois)

### 1.1 Paquets

Dans `backend/` :

```bash
composer require spatie/laravel-backup jeffersongoncalves/flysystem-google-drive
php artisan config:clear
```

- L'extension PHP **zip** doit être activée (`php.ini` : `extension=zip`, puis redémarrer le serveur PHP).
  Vérification : `php -m` doit afficher `zip`.
- Composer choisit la version adaptée à votre PHP (PHP 8.3 → laravel-backup 10.3, PHP 8.4 → 10.5).
- `composer.json` contient déjà le réglage qui ne garde que l'API Google Drive dans
  `vendor/google/apiclient-services` (sinon plus de 200 Mo de fichiers inutiles).

### 1.2 mysqldump

La sauvegarde de la base utilise le programme `mysqldump` fourni avec MySQL / MariaDB.
S'il n'est pas dans le `PATH`, indiquez son dossier dans `backend/.env` :

```dotenv
# WAMP (MariaDB, port 3307)
DB_DUMP_BINARY_PATH='C:\wamp64\bin\mariadb\mariadb11.4.2\bin'
# XAMPP
# DB_DUMP_BINARY_PATH='C:\xampp\mysql\bin'
# Laragon
# DB_DUMP_BINARY_PATH='C:\laragon\bin\mysql\mysql-8.0.30-winx64\bin'
```

Gardez les guillemets simples (les barres obliques inverses restent telles quelles) et adaptez le numéro de version au dossier présent sur votre PC.

### 1.3 Planificateur (indispensable pour la sauvegarde de 22 h)

La sauvegarde de 22 h passe par le planificateur de Laravel, qui doit être lancé **chaque minute**.
Le bouton « Sauvegarder maintenant » démarre la sauvegarde tout de suite, sans attendre le
planificateur (si ce démarrage immédiat échoue, le planificateur prend le relais dans la minute).

**Windows (PC ou serveur)** — une seule fois : double-cliquez sur
`backend\scripts\planificateur-installer.bat`. Il trouve `php.exe` (PATH, puis `C:\xampp\php\php.exe`,
Laragon, WAMP) et crée la tâche **« ESEFA GED - planificateur »** : `php artisan schedule:run` chaque
minute, **sans fenêtre**, même sur batterie, et elle reprend toute seule après un redémarrage
(dès que votre session Windows est ouverte). Si PHP n'est pas trouvé :
`planificateur-installer.bat C:\chemin\vers\php.exe`.
Pour la retirer : `backend\scripts\planificateur-desinstaller.bat`.
Vérification : Planificateur de tâches Windows, ou `schtasks /Query /TN "ESEFA GED - planificateur"`.
L'ordinateur doit être allumé (session ouverte) à 22 h ; sinon la sauvegarde est sautée et les
administrateurs sont prévenus le lendemain à 8 h.

**Linux (serveur de production)** — `crontab -e` :

```
* * * * * cd /var/www/myged/backend && php artisan schedule:run >> /dev/null 2>&1
```

**Développement** — laisser tourner dans un terminal : `php artisan schedule:work`.

Tâches planifiées (`php artisan schedule:list`) :

| Quand | Commande | Rôle |
| --- | --- | --- |
| Tous les jours à 22:00 (`MYGED_BACKUP_TIME`) | `myged:backup --trigger=scheduled` | sauvegarde + nettoyage + contrôle |
| Chaque minute | `myged:backup --pending` | lance une sauvegarde demandée depuis la plateforme |
| Tous les jours à 08:00 | `backup:monitor` | prévient si la sauvegarde de la nuit manque |

---

## 2. Relier Google Drive

1. Ouvrez [Google Cloud Console](https://console.cloud.google.com/), créez un projet
   (ex. « ESEFA GED Sauvegardes ») et activez **Google Drive API** (API et services › Bibliothèque).
2. **Écran de consentement OAuth** : type « Externe », renseignez le nom et votre e-mail, puis
   **publiez l'application** (« En production »). En mode « Test », le jeton expire au bout de
   7 jours et les sauvegardes vers Drive s'arrêtent sans prévenir.
3. **Identifiants › Créer des identifiants › ID client OAuth** : type **Application Web**,
   URI de redirection autorisé : `https://developers.google.com/oauthplayground`.
   Notez l'**ID client** et le **code secret**.
4. Ouvrez l'[OAuth Playground](https://developers.google.com/oauthplayground) avec le compte
   Google qui recevra les sauvegardes : roue dentée › cochez « Use your own OAuth credentials »,
   collez l'ID et le secret ; à gauche, saisissez le scope `https://www.googleapis.com/auth/drive`,
   « Authorize APIs », acceptez, puis « Exchange authorization code for tokens ».
   Copiez le **refresh token**.
5. Dans `backend/.env` :

   ```dotenv
   GOOGLE_DRIVE_CLIENT_ID=xxxxxxxx.apps.googleusercontent.com
   GOOGLE_DRIVE_CLIENT_SECRET=xxxxxxxx
   GOOGLE_DRIVE_REFRESH_TOKEN=1//xxxxxxxx
   # Facultatif : dossier racine sur le Drive (nom ou identifiant)
   # GOOGLE_DRIVE_FOLDER=
   ```

6. `php artisan config:clear`, puis **« Sauvegarder maintenant »** dans la page Sauvegardes
   (ou `php artisan myged:backup`). La carte Google Drive doit passer à « À jour » et le dossier
   « ESEFA GED - Sauvegardes » apparaît dans le Drive.

Ne partagez jamais ces trois valeurs : elles donnent accès au Drive.

---

## 3. Utilisation

- **Automatique** : tous les jours à 22 h.
- **Manuelle** : page Sauvegardes › « Sauvegarder maintenant » (démarre dans la minute), ou
  `php artisan myged:backup` dans `backend/`.
- **Conservation** : toutes les archives pendant 7 jours, puis 1 par jour pendant 16 jours,
  1 par semaine pendant 8 semaines, 1 par mois pendant 4 mois et 1 par an pendant 2 ans.
  La plus récente n'est jamais supprimée. Au-delà de 5 Go par destination (`BACKUP_MAX_STORAGE_MB`),
  les plus anciennes sont supprimées.
- **Si Google Drive est injoignable**, la copie sur le serveur est quand même gardée ; la
  sauvegarde est marquée « enregistrée en partie » et les administrateurs reçoivent une notification.
- **Historique** : chaque événement est écrit dans le journal d'activité (`backup.succeeded`,
  `backup.failed`, `backup.unhealthy`, `backup.requested`, `backup.downloaded`…).

Réglages dans `backend/.env` :

| Variable | Par défaut | Rôle |
| --- | --- | --- |
| `MYGED_BACKUP_TIME` | `22:00` | heure de la sauvegarde quotidienne |
| `DB_DUMP_BINARY_PATH` | vide | dossier de `mysqldump` |
| `MYGED_BACKUP_LAUNCH_NOW` | `true` | « Sauvegarder maintenant » démarre aussitôt (sinon via le planificateur) |
| `PHP_CLI_PATH` | vide | `php.exe` utilisé pour ce démarrage immédiat (détecté automatiquement) |
| `BACKUP_NAME` | `ESEFA GED - Sauvegardes` | nom du dossier des archives |
| `BACKUP_MAX_STORAGE_MB` | `5000` | limite d'espace par destination |
| `BACKUP_ARCHIVE_PASSWORD` | vide | mot de passe des archives (vide = sans mot de passe) |
| `GOOGLE_DRIVE_*` | vide | accès Google Drive (section 2) |

Le reste est dans `backend/config/backup.php`.

---

## 4. Restaurer une sauvegarde

La restauration n'est volontairement pas proposée dans la plateforme (elle remplace toutes les
données). Procédure manuelle, de préférence d'abord sur une copie de test :

1. Téléchargez l'archive (page Sauvegardes ou Google Drive) et décompressez-la. Elle contient
   `db-dumps/mysql-GED.sql`, `private/…` et `public/…`.
2. Mettez la plateforme en maintenance : `php artisan down`.
3. Base de données (remplace le contenu actuel) :

   ```bash
   mysql -u root -p -P 3307 GED < db-dumps/mysql-GED.sql
   ```

4. Fichiers : copiez les dossiers `private` et `public` de l'archive dans `backend/storage/app/`
   (remplacez les dossiers existants).
5. `php artisan up`, puis vérifiez quelques documents.

---

## 5. En cas de problème

| Message | Que faire |
| --- | --- |
| « La sauvegarde demandée n'a pas démarré » | le démarrage immédiat a échoué et le planificateur ne tourne pas : lancer `scripts\planificateur-installer.bat` (section 1.3) ; si besoin, indiquer `PHP_CLI_PATH='C:\xampp\php\php.exe'` dans `.env` |
| `mysqldump` introuvable / « not recognized » | renseigner `DB_DUMP_BINARY_PATH` (section 1.2) |
| `Class "ZipArchive" not found` | activer `extension=zip` dans `php.ini` |
| Google Drive « Injoignable », `invalid_grant` | jeton expiré ou révoqué : application en mode Test ? Refaire l'étape 4 de la section 2 |
| Google Drive « Non relié » | les trois variables `GOOGLE_DRIVE_*` ne sont pas toutes renseignées, ou `php artisan config:clear` n'a pas été lancé |

Commandes utiles : `php artisan backup:list` (état des destinations), `php artisan myged:backup`
(sauvegarde immédiate avec messages détaillés).
