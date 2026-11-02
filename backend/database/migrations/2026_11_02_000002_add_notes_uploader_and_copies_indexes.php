<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'mongodb';

    public function up(): void
    {
        Schema::connection('mongodb')->table('notes', function (Blueprint $table) {
            $table->index(['uploader_id' => 1, 'created_at' => -1]);
            $table->index(['duplicate_of_id' => 1, 'status' => 1, 'created_at' => -1]);
        });
    }

    public function down(): void
    {
        Schema::connection('mongodb')->table('notes', function (Blueprint $table) {
            $table->dropIndex(['uploader_id' => 1, 'created_at' => -1]);
            $table->dropIndex(['duplicate_of_id' => 1, 'status' => 1, 'created_at' => -1]);
        });
    }
};
