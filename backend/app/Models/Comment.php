<?php

namespace App\Models;

use App\Casts\NullableObjectId;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use MongoDB\Laravel\Eloquent\Casts\ObjectId;
use MongoDB\Laravel\Eloquent\Model;

class Comment extends Model
{
    public const STATUSES = [
        'visible',
        'hidden',
        'removed',
        'deleted',
    ];

    protected $connection = 'mongodb';

    protected $table = 'comments';

    protected $fillable = [
        'body',
    ];

    protected function casts(): array
    {
        return [
            'note_id' => ObjectId::class,
            'user_id' => ObjectId::class,
            'parent_id' => NullableObjectId::class,
            'report_count' => 'integer',
            'edited_at' => 'datetime',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }
}
