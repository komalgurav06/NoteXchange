<?php

namespace App\Models;

use MongoDB\Laravel\Eloquent\Model;

class Badge extends Model
{
    protected $connection = 'mongodb';

    protected $table = 'badges';

    protected $guarded = ['*'];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'sort_order' => 'integer',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }
}
