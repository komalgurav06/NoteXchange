<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'mongodb';

    public function up(): void
    {
        Schema::connection('mongodb')->create('subjects', function (Blueprint $table) {
            $table->unique(['department_id', 'semester_id', 'code']);
            $table->index(['department_id' => 1, 'semester_id' => 1, 'is_active' => 1]);
        });
    }

    public function down(): void
    {
        Schema::connection('mongodb')->dropIfExists('subjects');
    }
};
