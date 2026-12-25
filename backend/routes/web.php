<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Mail;

Route::inertia('/', 'welcome')->name('home');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::inertia('dashboard', 'dashboard')->name('dashboard');
});

require __DIR__.'/settings.php';



Route::get('/test-mail', function () {

    Mail::raw('Test email from Laravel Gmail SMTP!', function ($message) {
        $message->to('mohamedisskessioui@gmail.com')
                ->subject('Laravel SMTP Test');
    });

    return 'Email sent successfully!';
});
