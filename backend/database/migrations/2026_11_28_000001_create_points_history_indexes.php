<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'mongodb';

    public function up(): void
    {
        Schema::connection('mongodb')->create('points_history', function (Blueprint $table) {
            $table->unique('idempotency_key', 'points_history_idempotency_key_unique');
            $table->index(['user_id' => 1, 'created_at' => -1], 'points_history_user_id_created_at');
            $table->index(['source_type' => 1, 'source_id' => 1], 'points_history_source_type_source_id');
            $table->index(['department_id' => 1, 'created_at' => -1], 'points_history_department_id_created_at');
            $table->index(['subject_id' => 1, 'created_at' => -1], 'points_history_subject_id_created_at');
            $table->index('note_id', 'points_history_note_id');
            $table->index('request_id', 'points_history_request_id');
        });
    }

    public function down(): void
    {
        Schema::connection('mongodb')->table('points_history', function (Blueprint $table) {
            foreach ([
                'points_history_idempotency_key_unique',
                'points_history_user_id_created_at',
                'points_history_source_type_source_id',
                'points_history_department_id_created_at',
                'points_history_subject_id_created_at',
                'points_history_note_id',
                'points_history_request_id',
            ] as $name) {
                $table->dropIndex($name);
            }
        });
    }
};
