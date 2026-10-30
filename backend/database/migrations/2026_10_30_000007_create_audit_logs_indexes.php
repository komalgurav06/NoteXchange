<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'mongodb';

    public function up(): void
    {
        Schema::connection('mongodb')->create('audit_logs', function (Blueprint $table) {
            $table->index(['created_at' => -1]);
            $table->index(['actor_id' => 1, 'created_at' => -1]);
            $table->index(['target_type' => 1, 'target_id' => 1]);
            $table->index(['action' => 1, 'created_at' => -1]);
        });
    }

    public function down(): void
    {
        Schema::connection('mongodb')->dropIfExists('audit_logs');
    }
};
