<?php

/*
 * MYGED — réglages propres au projet (fichier ajouté, pas de modification des
 * fichiers de configuration Laravel).
 */
return [
    // Adresse du frontend React : sert à construire les liens publics (/l/{token}).
    'frontend_url' => env('FRONTEND_URL', 'http://127.0.0.1:3000'),

    // Taille maximale d'un fichier accepté par l'application (Ko). PHP peut imposer
    // une limite plus basse : voir upload_max_filesize et post_max_size dans php.ini.
    'max_upload_kb' => (int) env('MYGED_MAX_UPLOAD_KB', 20480),

    // Types de fichiers acceptés pour un document et ses nouvelles versions.
    'allowed_mimes' => 'pdf,doc,docx,xls,xlsx,ppt,pptx,odt,ods,txt,csv,png,jpg,jpeg',

    // Types affichés dans le navigateur ; tout autre type est téléchargé
    // (évite qu'un fichier HTML ou SVG s'exécute dans l'application).
    'inline_mimes' => ['application/pdf', 'image/png', 'image/jpeg', 'image/gif', 'text/plain'],

    // OCR for uploaded image documents (requires the Tesseract executable).
    // MYGED : mot de passe oublié. Code de démonstration (toujours le même, affiché sur la page) :
    // « 0000 » par défaut hors production ; PASSWORD_RESET_DEMO_CODE= (vide) pour un vrai code à 6 chiffres.
    'password_reset' => [
        'demo_code' => env('PASSWORD_RESET_DEMO_CODE', env('APP_ENV', 'production') === 'production' ? null : '0000'),
        'expires_minutes' => (int) env('PASSWORD_RESET_EXPIRES_MINUTES', 15),
    ],

    'ocr' => [
        'binary' => env('OCR_TESSERACT_BINARY', PHP_OS_FAMILY === 'Windows'
            ? 'C:/Program Files/Tesseract-OCR/tesseract.exe'
            : 'tesseract'),
        'data_path' => env('OCR_TESSERACT_DATA_PATH', getenv('LOCALAPPDATA')
            ? str_replace('\\', '/', getenv('LOCALAPPDATA')).'/Tesseract-OCR/tessdata'
            : null),
        'pdftotext_binary' => env('OCR_PDFTOTEXT_BINARY', 'pdftotext'),
        'pdftoppm_binary' => env('OCR_PDFTOPPM_BINARY', 'pdftoppm'),
        'language' => env('OCR_TESSERACT_LANGUAGE', 'eng+fra+ara'),
        'timeout' => (int) env('OCR_TESSERACT_TIMEOUT', 90),
        'max_pdf_pages' => (int) env('OCR_MAX_PDF_PAGES', 10),
        // MYGED : images lues par OCR dans un document Word/Excel/PowerPoint presque sans texte
        'max_office_images' => (int) env('OCR_MAX_OFFICE_IMAGES', 10),
    ],

    // Tableau de bord : objectif (en %) de documents bien classés
    // (dossier + catégorie + au moins une étiquette).
    'dashboard_classification_target' => (int) env('MYGED_CLASSIFICATION_TARGET', 80),

    // E-mails envoyés par la plateforme (code de réinitialisation, sauvegardes) :
    // ville de la ligne « Agadir, le … » et site affiché en bas de l'e-mail.
    'mail' => [
        'city' => env('MYGED_MAIL_CITY', 'Agadir'),
        'website' => env('MYGED_MAIL_WEBSITE', 'www.e-docyra.com'),
    ],

    // Sauvegardes (spatie/laravel-backup, voir config/backup.php et docs/SAUVEGARDE.md)
    'backup' => [
        // E-mail aux administrateurs à la fin de chaque sauvegarde (réussie, partielle ou échouée)
        'mail' => (bool) env('MYGED_BACKUP_MAIL', true),
        // Adresses qui reçoivent aussi ce compte rendu (séparées par des virgules), par exemple
        // la vraie adresse de l'administrateur quand le compte admin a une adresse de démonstration.
        'mail_to' => array_values(array_filter(array_map('trim', explode(',', (string) env('MYGED_BACKUP_MAIL_TO', ''))))),

        // Heure de la sauvegarde automatique quotidienne (HH:MM, fuseau de l'application)
        'time' => env('MYGED_BACKUP_TIME', '22:00'),

        // Dossier qui contient mysqldump (ex. C:\wamp64\bin\mariadb\mariadb11.4.2\bin).
        // Vide : mysqldump doit être accessible dans le PATH.
        'dump_binary_path' => env('DB_DUMP_BINARY_PATH'),

        // « Sauvegarder maintenant » démarre la sauvegarde aussitôt, en arrière-plan.
        // false : la demande attend le planificateur (dans la minute).
        'launch_immediately' => (bool) env('MYGED_BACKUP_LAUNCH_NOW', true),

        // php.exe à utiliser pour ce lancement (vide : détecté automatiquement)
        'php_binary' => env('PHP_CLI_PATH'),

        // Google Drive : identifiants OAuth (application Web) et dossier racine facultatif
        'google' => [
            'client_id' => env('GOOGLE_DRIVE_CLIENT_ID'),
            'client_secret' => env('GOOGLE_DRIVE_CLIENT_SECRET'),
            'refresh_token' => env('GOOGLE_DRIVE_REFRESH_TOKEN'),
            'folder' => env('GOOGLE_DRIVE_FOLDER'),
        ],
    ],
];
