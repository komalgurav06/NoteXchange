<?php

namespace App\Models;

use App\Casts\NullableObjectId;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use MongoDB\Laravel\Eloquent\Casts\ObjectId;
use MongoDB\Laravel\Eloquent\Model;

class NoteRequest extends Model
{
    protected $connection = 'mongodb';

    protected $table = 'requests';

    public const STATUSES = ['open', 'fulfilled', 'closed', 'removed'];

    protected $fillable = [
        'topic',
        'description',
    ];

    protected function casts(): array
    {
        return [
            'requester_id' => ObjectId::class,
            'department_id' => ObjectId::class,
            'semester_id' => ObjectId::class,
            'subject_id' => ObjectId::class,
            'fulfilled_note_id' => NullableObjectId::class,
            'fulfilled_by' => NullableObjectId::class,
            'removed_by' => NullableObjectId::class,
            'upvote_count' => 'integer',
            'fulfilled_at' => 'datetime',
            'closed_at' => 'datetime',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requester_id');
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

    public function fulfilledNote(): BelongsTo
    {
        return $this->belongsTo(Note::class, 'fulfilled_note_id');
    }

    public function upvotes(): HasMany
    {
        return $this->hasMany(RequestUpvote::class, 'request_id');
    }
}
