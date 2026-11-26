<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use MongoDB\Laravel\Eloquent\Casts\ObjectId;
use MongoDB\Laravel\Eloquent\Model;

class RequestUpvote extends Model
{
    protected $connection = 'mongodb';

    protected $table = 'request_upvotes';

    public const UPDATED_AT = null;

    protected $fillable = [
        'request_id',
        'user_id',
    ];

    protected function casts(): array
    {
        return [
            'request_id' => ObjectId::class,
            'user_id' => ObjectId::class,
            'created_at' => 'datetime',
        ];
    }

    public function request(): BelongsTo
    {
        return $this->belongsTo(NoteRequest::class, 'request_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
