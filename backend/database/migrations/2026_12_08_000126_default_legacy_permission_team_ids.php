<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Older local databases were created with Spatie teams enabled. The current
     * application has teams disabled, so its inserts omit team_id. Give that
     * leftover column a neutral default instead of requiring a destructive reset.
     */
    public function up(): void
    {
        if (DB::getDriverName() !== 'mysql') {
            return;
        }

        foreach (['model_has_roles', 'model_has_permissions'] as $table) {
            if (Schema::hasTable($table) && Schema::hasColumn($table, 'team_id')) {
                DB::statement("ALTER TABLE `{$table}` MODIFY `team_id` BIGINT UNSIGNED NOT NULL DEFAULT 0");
            }
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'mysql') {
            return;
        }

        foreach (['model_has_roles', 'model_has_permissions'] as $table) {
            if (Schema::hasTable($table) && Schema::hasColumn($table, 'team_id')) {
                DB::statement("ALTER TABLE `{$table}` MODIFY `team_id` BIGINT UNSIGNED NOT NULL");
            }
        }
    }
};
