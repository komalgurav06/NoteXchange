<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'mongodb';

    public function up(): void
    {
        Schema::connection('mongodb')->create('requests', function (Blueprint $table) {
            $table->index(['status' => 1, 'department_id' => 1, 'semester_id' => 1, 'created_at' => -1]);
            $table->index(['requester_id' => 1, 'created_at' => -1]);
            $table->index(['subject_id' => 1, 'status' => 1]);
            $table->index(['upvote_count' => -1]);
        });
    }

    public function down(): void
    {
        Schema::connection('mongodb')->dropIfExists('requests');
    }
};
