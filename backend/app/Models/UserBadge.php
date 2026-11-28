<?php

namespace App\Models;

use App\Casts\NullableObjectId;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use MongoDB\Laravel\Eloquent\Casts\ObjectId;
use MongoDB\Laravel\Eloquent\Model;

class UserBadge extends Model
{
    public const UPDATED_AT = null;

    protected $connection = 'mongodb';

    protected $table = 'user_badges';

    protected $guarded = ['*'];

    protected function casts(): array
    {
        return [
            'user_id' => ObjectId::class,
            'badge_id' => ObjectId::class,
            'source_id' => NullableObjectId::class,
            'awarded_at' => 'datetime',
            'created_at' => 'datetime',
        ];
    }

    public function badge(): BelongsTo
    {
        return $this->belongsTo(Badge::class, 'badge_id');
    }
}
