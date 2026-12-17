<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * MYGED (16/12/2026) — Étiquettes personnelles.
 * user_id NULL  = étiquette par défaut, proposée à tout le monde ;
 * user_id = id  = étiquette personnelle, visible par son seul créateur.
 * Le nom n'est plus unique pour toute la table mais par propriétaire.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('tags', 'user_id')) {
            return;
        }

        Schema::table('tags', function (Blueprint $table) {
            $table->foreignId('user_id')->nullable()->after('id')
                ->constrained()->cascadeOnDelete();
        });

        Schema::table('tags', function (Blueprint $table) {
            $table->dropUnique('tags_name_unique');
            $table->unique(['name', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::table('tags', function (Blueprint $table) {
            $table->dropUnique(['name', 'user_id']);
        });

        Schema::table('tags', function (Blueprint $table) {
            $table->dropConstrainedForeignId('user_id');
            $table->unique('name');
        });
    }
};
