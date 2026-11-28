<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'mongodb';

    public function up(): void
    {
        Schema::connection('mongodb')->create('user_badges', function (Blueprint $table) {
            $table->unique(['user_id' => 1, 'badge_id' => 1], 'user_badges_user_id_badge_id_unique');
            $table->index(['badge_id' => 1, 'awarded_at' => -1], 'user_badges_badge_id_awarded_at');
            $table->index(['user_id' => 1, 'awarded_at' => -1], 'user_badges_user_id_awarded_at');
        });
    }

    public function down(): void
    {
        Schema::connection('mongodb')->table('user_badges', function (Blueprint $table) {
            $table->dropIndex('user_badges_user_id_badge_id_unique');
            $table->dropIndex('user_badges_badge_id_awarded_at');
            $table->dropIndex('user_badges_user_id_awarded_at');
        });
    }
};
