<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    protected $connection = 'mongodb';

    public function up(): void
    {
        Schema::connection('mongodb')->create('notes', function (Blueprint $table) {
            $table->index(['status' => 1, 'department_id' => 1, 'semester_id' => 1, 'subject_id' => 1, 'created_at' => -1]);
            $table->index(['status' => 1, 'download_count' => -1]);
            $table->index(['status' => 1, 'rating_average' => -1]);
            $table->index(['uploader_id' => 1, 'created_at' => -1]);
            $table->index(['file_hash' => 1]);
            $table->index(['tags' => 1]);
            $table->index(['version_of_id' => 1]);

            $table->index([
                'title' => 'text',
                'description' => 'text',
                'tags' => 'text',
                'professor_name' => 'text',
                'subject_name' => 'text',
                'uploader_name' => 'text',
            ]);
        });
    }

    public function down(): void
    {
        Schema::connection('mongodb')->dropIfExists('notes');
    }
};
