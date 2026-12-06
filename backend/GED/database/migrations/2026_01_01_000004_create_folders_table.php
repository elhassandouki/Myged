<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('folders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('parent_id')->nullable()
                ->constrained('folders')->cascadeOnDelete();
            $table->foreignId('user_id')                 // créateur
                ->constrained()->restrictOnDelete();
            $table->foreignId('department_id')->nullable()
                ->constrained()->nullOnDelete();
            $table->string('name');
            $table->text('description')->nullable();
            $table->string('path')->nullable()->index(); // chemin matérialisé : /1/4/9/
            $table->timestamps();
            $table->softDeletes();                       // corbeille
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('folders');
    }
};
