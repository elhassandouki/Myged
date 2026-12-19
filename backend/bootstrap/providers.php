<?php

use App\Providers\AppServiceProvider;
use App\Providers\FortifyServiceProvider;
use App\Providers\GedBackupServiceProvider;

return [
    AppServiceProvider::class,
    FortifyServiceProvider::class,
    GedBackupServiceProvider::class, // MYGED : sauvegardes (spatie/laravel-backup)
];
