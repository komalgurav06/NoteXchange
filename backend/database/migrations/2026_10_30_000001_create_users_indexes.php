<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'mongodb';

    public function up(): void
    {
        Schema::connection('mongodb')->create('users', function (Blueprint $table) {
            $table->unique('email');
            $table->sparse_and_unique('enrollment_number');

            $table->index(['status' => 1, 'created_at' => -1]);
            $table->index(['department_id' => 1, 'semester_id' => 1, 'status' => 1]);
            $table->index(['role' => 1, 'status' => 1]);
            $table->index(['points_total' => -1, '_id' => 1]);
        });
    }

    public function down(): void
    {
        Schema::connection('mongodb')->dropIfExists('users');
    }
};
