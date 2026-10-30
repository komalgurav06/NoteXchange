<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use MongoDB\Laravel\Eloquent\Casts\ObjectId;
use MongoDB\Laravel\Eloquent\Model;

class Semester extends Model
{
    protected $connection = 'mongodb';

    protected $table = 'semesters';

    protected $fillable = [
        'department_id',
        'number',
        'label',
        'is_active',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'department_id' => ObjectId::class,
            'number' => 'integer',
            'is_active' => 'boolean',
            'sort_order' => 'integer',
            'created_by' => ObjectId::class,
        ];
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class, 'department_id');
    }

    public function subjects(): HasMany
    {
        return $this->hasMany(Subject::class, 'semester_id');
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class, 'semester_id');
    }
}
