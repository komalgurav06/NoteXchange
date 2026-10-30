<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'mongodb';

    public function up(): void
    {
        Schema::connection('mongodb')->table('sessions', function (Blueprint $table) {
            $table->expire('expires_at', 0);
            $table->index('user_id');
        });
    }

    public function down(): void
    {
        Schema::connection('mongodb')->table('sessions', function (Blueprint $table) {
            $table->dropIndexIfExists('expires_at_1');
            $table->dropIndexIfExists('user_id_1');
        });
    }
};
