<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('document_versions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('document_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')                  // auteur du dépôt
                ->constrained()->restrictOnDelete();
            $table->unsignedInteger('version_number');
            $table->string('original_name');
            $table->string('file_path');                  // chemin sur le disque privé
            $table->string('mime_type', 100);
            $table->string('extension', 10)->nullable();
            $table->unsignedBigInteger('size');           // octets
            $table->char('checksum', 64)->index();        // SHA-256
            $table->string('change_note', 500)->nullable();
            $table->timestamps();

            $table->unique(['document_id', 'version_number']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('document_versions');
    }
};
