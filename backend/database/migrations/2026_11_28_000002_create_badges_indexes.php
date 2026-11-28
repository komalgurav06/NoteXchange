<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'mongodb';

    public function up(): void
    {
        Schema::connection('mongodb')->create('badges', function (Blueprint $table) {
            $table->unique('code', 'badges_code_unique');
            $table->index(['is_active' => 1, 'sort_order' => 1], 'badges_is_active_sort_order');
        });
    }

    public function down(): void
    {
        Schema::connection('mongodb')->table('badges', function (Blueprint $table) {
            $table->dropIndex('badges_code_unique');
            $table->dropIndex('badges_is_active_sort_order');
        });
    }
};
