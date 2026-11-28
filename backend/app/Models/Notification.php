<?php

namespace App\Models;

use MongoDB\Laravel\Eloquent\Casts\ObjectId;
use MongoDB\Laravel\Eloquent\Model;

class Notification extends Model
{
    protected $connection = 'mongodb';

    protected $table = 'notifications';

    public const TYPES = [
        'registration_approved',
        'registration_rejected',
        'request_fulfilled',
        'request_removed',
        'comment_reply',
        'report_resolved',
        'note_hidden',
        'note_restored',
        'user_suspended',
        'subject_approved',
        'subject_rejected',
        'badge_awarded',
    ];

    protected $fillable = [
        'user_id',
        'type',
        'title',
        'body',
        'data',
        'read_at',
        'dedupe_key',
    ];

    protected function casts(): array
    {
        return [
            'user_id' => ObjectId::class,
            'data' => 'array',
            'read_at' => 'datetime',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }
}
