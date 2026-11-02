<?php

namespace App\Models;

use App\Casts\NullableObjectId;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use MongoDB\Laravel\Eloquent\Casts\ObjectId;
use MongoDB\Laravel\Eloquent\Model;

class Note extends Model
{
    public const MATERIAL_TYPES = [
        'mid_sem',
        'end_sem',
        'important_questions',
        'assignments',
        'general_notes',
    ];

    public const STATUSES = [
        'published',
        'hidden',
        'removed',
        'deleted',
    ];

    public const DUPLICATE_STATUSES = [
        'none',
        'suspected',
        'confirmed',
        'dismissed',
    ];

    protected $connection = 'mongodb';

    protected $table = 'notes';

    protected $fillable = [
        'title',
        'description',
        'subject_id',
        'material_type',
        'tags',
        'professor_name',
        'academic_year',
    ];

    protected $hidden = [
        'file_disk',
        'file_path',
        'file_hash',
        'original_filename',
        'subject_name',
        'uploader_name',
    ];

    protected $attributes = [
        'duplicate_status' => 'none',
    ];

    protected function casts(): array
    {
        return [
            'department_id' => ObjectId::class,
            'semester_id' => ObjectId::class,
            'subject_id' => ObjectId::class,
            'uploader_id' => ObjectId::class,
            'duplicate_of_id' => NullableObjectId::class,
            'version_of_id' => NullableObjectId::class,
            'hidden_by' => NullableObjectId::class,
            'removed_by' => NullableObjectId::class,
            'file_size' => 'integer',
            'page_count' => 'integer',
            'version_number' => 'integer',
            'download_count' => 'integer',
            'view_count' => 'integer',
            'comment_count' => 'integer',
            'rating_count' => 'integer',
            'rating_sum' => 'integer',
            'report_count' => 'integer',
            'rating_average' => 'float',
            'published_at' => 'datetime',
            'hidden_at' => 'datetime',
            'removed_at' => 'datetime',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class, 'department_id');
    }

    public function semester(): BelongsTo
    {
        return $this->belongsTo(Semester::class, 'semester_id');
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class, 'subject_id');
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploader_id');
    }

    public function duplicateOf(): BelongsTo
    {
        return $this->belongsTo(self::class, 'duplicate_of_id');
    }

    public function copies(): HasMany
    {
        return $this->hasMany(self::class, 'duplicate_of_id');
    }
}
