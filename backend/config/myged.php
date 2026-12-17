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
];
