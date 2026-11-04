<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'mongodb';

    public function up(): void
    {
        Schema::connection('mongodb')->create('comments', function (Blueprint $table) {
            $table->index(['note_id' => 1, 'status' => 1, 'created_at' => 1]);
            $table->index(['parent_id' => 1]);
            $table->index(['user_id' => 1, 'created_at' => -1]);
        });
    }

    public function down(): void
    {
        Schema::connection('mongodb')->dropIfExists('comments');
    }
};
