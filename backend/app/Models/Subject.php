<?php

namespace App\Models;

use App\Casts\NullableObjectId;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use MongoDB\Laravel\Eloquent\Casts\ObjectId;
use MongoDB\Laravel\Eloquent\Model;

class Subject extends Model
{
    protected $connection = 'mongodb';

    protected $table = 'subjects';

    protected $fillable = [
        'department_id',
        'semester_id',
        'code',
        'name',
        'description',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'department_id' => ObjectId::class,
            'semester_id' => ObjectId::class,
            'is_active' => 'boolean',
            'created_by' => ObjectId::class,
            'suggested_by' => NullableObjectId::class,
            'suggestion_status' => 'string',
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
}
