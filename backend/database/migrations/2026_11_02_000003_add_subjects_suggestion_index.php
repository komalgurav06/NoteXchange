<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'mongodb';

    public function up(): void
    {
        Schema::connection('mongodb')->table('subjects', function (Blueprint $table) {
            $table->index(['suggestion_status' => 1, 'created_at' => -1]);
        });
    }

    public function down(): void
    {
        Schema::connection('mongodb')->table('subjects', function (Blueprint $table) {
            $table->dropIndex(['suggestion_status' => 1, 'created_at' => -1]);
        });
    }
};
