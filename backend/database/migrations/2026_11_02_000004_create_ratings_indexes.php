<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'mongodb';

    public function up(): void
    {
        Schema::connection('mongodb')->create('ratings', function (Blueprint $table) {
            $table->unique(['note_id' => 1, 'user_id' => 1]);
            $table->index(['note_id' => 1, 'status' => 1]);
        });
    }

    public function down(): void
    {
        Schema::connection('mongodb')->dropIfExists('ratings');
    }
};
