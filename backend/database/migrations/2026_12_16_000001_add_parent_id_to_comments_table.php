<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * MYGED (16/12/2026) — Réponses aux commentaires.
 * Ajout additif : une réponse pointe vers le commentaire auquel elle répond.
 * Supprimer un commentaire supprime ses réponses.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('comments', 'parent_id')) {
            return;
        }

        Schema::table('comments', function (Blueprint $table) {
            $table->foreignId('parent_id')->nullable()->after('user_id')
                ->constrained('comments')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('comments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('parent_id');
        });
    }
};
