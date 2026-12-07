<?php

return [
    'paths' => ['api/*', 'sanctum/csrf-cookie'],
    'allowed_methods' => ['*'],
    'allowed_origins' => explode(',', env('CORS_ALLOWED_ORIGINS', 'http://127.0.0.1:3000')),
    'allowed_origins_patterns' => [],
    'allowed_headers' => ['*'],
    // MYGED : le front lit le nom du fichier lors des téléchargements (fetch + blob).
    'exposed_headers' => ['Content-Disposition'],
    'max_age' => 0,
    'supports_credentials' => true,
];
