<?php

namespace App\Models;

use MongoDB\Laravel\Eloquent\Casts\ObjectId;
use MongoDB\Laravel\Eloquent\Model;

class Rating extends Model
{
    public const STATUSES = [
        'active',
        'hidden',
        'removed',
    ];

    protected $connection = 'mongodb';

    protected $table = 'ratings';

    protected $fillable = [
        'value',
    ];

    protected function casts(): array
    {
        return [
            'note_id' => ObjectId::class,
            'user_id' => ObjectId::class,
            'value' => 'integer',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }
}
