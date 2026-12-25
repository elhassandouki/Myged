<?php

use App\Providers\AppServiceProvider;
use App\Providers\GedBackupServiceProvider;

return [
    AppServiceProvider::class,
    GedBackupServiceProvider::class, // MYGED : sauvegardes (spatie/laravel-backup)
];
