<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'mongodb';

    public function up(): void
    {
        Schema::connection('mongodb')->table('notifications', function (Blueprint $table) {
            $table->unique(
                ['user_id' => 1, 'dedupe_key' => 1],
                'notifications_user_id_dedupe_key_partial_unique',
                null,
                ['partialFilterExpression' => ['dedupe_key' => ['$exists' => true]]],
            );
        });
    }

    public function down(): void
    {
        Schema::connection('mongodb')->table('notifications', function (Blueprint $table) {
            $table->dropIndex('notifications_user_id_dedupe_key_partial_unique');
        });
    }
};
