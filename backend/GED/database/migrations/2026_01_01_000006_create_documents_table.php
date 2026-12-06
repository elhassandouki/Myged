<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('documents', function (Blueprint $table) {
            $table->id();
            $table->string('reference', 30)->unique();   // DOC-2026-000123
            $table->string('title');
            $table->text('description')->nullable();
            $table->foreignId('folder_id')->nullable()
                ->constrained()->restrictOnDelete();
            $table->foreignId('category_id')->nullable()
                ->constrained()->nullOnDelete();
            $table->foreignId('user_id')                  // propriétaire
                ->constrained()->restrictOnDelete();
            $table->foreignId('department_id')->nullable()
                ->constrained()->nullOnDelete();
            $table->enum('status', ['draft', 'active', 'archived'])
                ->default('active')->index();
            $table->enum('confidentiality', ['public', 'internal', 'confidential'])
                ->default('internal')->index();
            $table->date('document_date')->nullable();
            $table->timestamp('archived_at')->nullable();
            $table->date('retention_until')->nullable();
            $table->longText('content_text')->nullable(); // texte extrait pour la recherche
            $table->timestamps();
            $table->softDeletes();                        // corbeille

            // Recherche plein texte (MySQL, MariaDB, PostgreSQL)
            if (in_array(Schema::getConnection()->getDriverName(), ['mysql', 'mariadb', 'pgsql'])) {
                $table->fullText(['title', 'description', 'content_text'], 'documents_search_fulltext');
            }
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('documents');
    }
};
