<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('shares', function (Blueprint $table) {
            $table->id();
            // Cible : un document OU un dossier
            $table->foreignId('document_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('folder_id')->nullable()->constrained()->cascadeOnDelete();
            // Émetteur
            $table->foreignId('shared_by')->constrained('users')->cascadeOnDelete();
            // Destinataire : un utilisateur OU un département
            $table->foreignId('user_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('department_id')->nullable()->constrained()->cascadeOnDelete();
            $table->enum('access_level', ['view', 'download', 'edit'])->default('view');
            $table->timestamp('expires_at')->nullable();
            $table->timestamps();
        });

        // Contraintes d'exclusivité (RG16, RG17). Aussi vérifiées dans le modèle Share.
        if (in_array(DB::getDriverName(), ['mysql', 'mariadb'])) {
            DB::statement('ALTER TABLE shares ADD CONSTRAINT shares_one_target_check
                CHECK ((document_id IS NOT NULL) + (folder_id IS NOT NULL) = 1)');
            DB::statement('ALTER TABLE shares ADD CONSTRAINT shares_one_recipient_check
                CHECK ((user_id IS NOT NULL) + (department_id IS NOT NULL) = 1)');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('shares');
    }
};
