<?php

/*
 * MYGED — configuration de spatie/laravel-backup.
 *
 * Chaque sauvegarde est une archive zip qui contient :
 *   - la base de données (export mysqldump, ou sqlite3 en développement) ;
 *   - les fichiers déposés (storage/app/private, dont GED/) et les avatars (storage/app/public).
 * Elle est copiée sur le disque « backups » (storage/app/backups) et, si les
 * identifiants Google sont renseignés dans .env, sur Google Drive (disque « google »).
 * Les deux disques sont déclarés dans App\Providers\GedBackupServiceProvider.
 *
 * Planification (routes/console.php) : tous les jours à MYGED_BACKUP_TIME (22:00).
 * Guide complet : docs/SAUVEGARDE.md
 */

use Spatie\Backup\Notifications\Notifiable;
use Spatie\Backup\Notifications\Notifications\BackupHasFailedNotification;
use Spatie\Backup\Notifications\Notifications\BackupWasSuccessfulNotification;
use Spatie\Backup\Notifications\Notifications\CleanupHasFailedNotification;
use Spatie\Backup\Notifications\Notifications\CleanupWasSuccessfulNotification;
use Spatie\Backup\Notifications\Notifications\HealthyBackupWasFoundNotification;
use Spatie\Backup\Notifications\Notifications\UnhealthyBackupWasFoundNotification;
use Spatie\Backup\Tasks\Cleanup\Strategies\DefaultStrategy;
use Spatie\Backup\Tasks\Monitor\HealthChecks\MaximumAgeInDays;
use Spatie\Backup\Tasks\Monitor\HealthChecks\MaximumStorageInMegabytes;

// Google Drive n'est utilisé que lorsque ses trois identifiants sont présents.
$googleConfigured = filled(env('GOOGLE_DRIVE_CLIENT_ID'))
    && filled(env('GOOGLE_DRIVE_CLIENT_SECRET'))
    && filled(env('GOOGLE_DRIVE_REFRESH_TOKEN'));

$disks = $googleConfigured ? ['backups', 'google'] : ['backups'];

// Chemins construits avec le séparateur du système. Sous Windows, storage_path('app/private')
// donne « …\storage\app/private » : spatie ne reconnaît alors plus le début du chemin et range les
// fichiers dans l'archive sous leur chemin complet « C:\… », que l'Explorateur Windows n'affiche pas
// (on ne voyait que la base de données). Avec DIRECTORY_SEPARATOR, l'archive contient
// « private\GED\<dossier>\… » et « public\avatars\… ».
$storageApp = storage_path('app');
$inStorageApp = fn (string $folder): string => $storageApp.DIRECTORY_SEPARATOR.$folder;
$backupName = env('BACKUP_NAME', 'E-docyra - Sauvegardes');

return [

    'backup' => [
        /*
         * Nom de la sauvegarde : c'est aussi le nom du dossier qui reçoit les
         * archives sur chaque disque (ex. Google Drive › « E-docyra - Sauvegardes »).
         */
        'name' => $backupName,

        'source' => [
            'files' => [
                'include' => [
                    $inStorageApp('private'),
                    $inStorageApp('public'),
                ],

                'exclude' => [
                    $inStorageApp('backups'),
                    $inStorageApp('backup-temp'),
                ],

                'follow_links' => false,

                'ignore_unreadable_directories' => true,

                // Chemins de l'archive relatifs à storage/app : « private/GED/… », « public/avatars/… »
                'relative_path' => $storageApp,
            ],

            /*
             * Connexions à exporter. Sous Windows, indiquez le dossier de mysqldump
             * dans DB_DUMP_BINARY_PATH (voir docs/SAUVEGARDE.md).
             */
            'databases' => [
                env('DB_CONNECTION', 'mysql'),
            ],
        ],

        'database_dump_compressor' => null,

        'database_dump_file_timestamp_format' => null,

        'database_dump_filename_base' => 'database',

        'database_dump_file_extension' => '',

        'destination' => [
            // -1 = ZipArchive::CM_DEFAULT (écrit ainsi pour ne pas planter si l'extension zip manque)
            'compression_method' => class_exists(ZipArchive::class) ? ZipArchive::CM_DEFAULT : -1,

            'compression_level' => 9,

            // Laisser vide : la date de chaque archive est lue dans son nom (2026-12-19-22-00-00.zip)
            'filename_prefix' => '',

            'disks' => $disks,

            // Si Google Drive est injoignable, la copie locale est quand même conservée
            'continue_on_failure' => true,
        ],

        'temporary_directory' => storage_path('app/backup-temp'),

        // Choix du projet : archives sans mot de passe
        'password' => env('BACKUP_ARCHIVE_PASSWORD'),

        'encryption' => 'default',

        // Vérifie que l'archive s'ouvre et contient des fichiers avant de l'envoyer
        'verify_backup' => true,

        'tries' => 2,

        'retry_delay' => 30,
    ],

    /*
     * Les notifications intégrées (e-mail, Slack…) sont désactivées : la
     * plateforme enregistre chaque événement dans le journal d'activité et
     * prévient les administrateurs par une notification interne
     * (App\Providers\GedBackupServiceProvider).
     */
    'notifications' => [
        'notifications' => [
            BackupHasFailedNotification::class => [],
            UnhealthyBackupWasFoundNotification::class => [],
            CleanupHasFailedNotification::class => [],
            BackupWasSuccessfulNotification::class => [],
            HealthyBackupWasFoundNotification::class => [],
            CleanupWasSuccessfulNotification::class => [],
        ],

        'notifiable' => Notifiable::class,

        'mail' => [
            'to' => env('BACKUP_MAIL_TO', 'admin@example.com'),

            'from' => [
                'address' => env('MAIL_FROM_ADDRESS', 'hello@example.com'),
                'name' => env('MAIL_FROM_NAME', 'E-docyra'),
            ],
        ],

        'slack' => [
            'webhook_url' => '',
            'channel' => null,
            'username' => null,
            'icon' => null,
        ],

        'discord' => [
            'webhook_url' => '',
            'username' => '',
            'avatar_url' => '',
        ],

        'webhook' => [
            'url' => '',
        ],
    ],

    'log_channel' => null,

    /*
     * Surveillance : une sauvegarde est « à vérifier » si la plus récente a
     * plus d'un jour ou si les archives dépassent 5 Go (5 120 Mo) sur un disque.
     * BACKUP_MAX_STORAGE_MB est en Mo de 1 024 Ko : 5120 = 5 Go, 10240 = 10 Go.
     */
    'monitor_backups' => [
        [
            'name' => $backupName,
            'disks' => $disks,
            'health_checks' => [
                MaximumAgeInDays::class => 1,
                MaximumStorageInMegabytes::class => (int) env('BACKUP_MAX_STORAGE_MB', 5120),
            ],
        ],
    ],

    /*
     * Conservation : tout garder 7 jours, puis une archive par jour pendant
     * 16 jours, une par semaine pendant 8 semaines, une par mois pendant
     * 4 mois et une par an pendant 2 ans. La plus récente n'est jamais supprimée.
     */
    'cleanup' => [
        'strategy' => DefaultStrategy::class,

        'default_strategy' => [
            'keep_all_backups_for_days' => 7,
            'keep_daily_backups_for_days' => 16,
            'keep_weekly_backups_for_weeks' => 8,
            'keep_monthly_backups_for_months' => 4,
            'keep_yearly_backups_for_years' => 2,
            'delete_oldest_backups_when_using_more_megabytes_than' => (int) env('BACKUP_MAX_STORAGE_MB', 5120),
        ],

        'tries' => 1,

        'retry_delay' => 0,
    ],

];
