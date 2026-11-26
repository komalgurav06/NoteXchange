<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'mongodb';

    public function up(): void
    {
        Schema::connection('mongodb')->table('request_upvotes', function (Blueprint $table) {
            $table->unique(['request_id' => 1, 'user_id' => 1]);
        });
    }

    public function down(): void
    {
        Schema::connection('mongodb')->table('request_upvotes', function (Blueprint $table) {
            $table->dropUnique(['request_id', 'user_id']);
        });
    }
};
