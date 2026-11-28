<?php

namespace App\Models;

use App\Casts\NullableObjectId;
use MongoDB\Laravel\Eloquent\Casts\ObjectId;
use MongoDB\Laravel\Eloquent\Model;
use RuntimeException;

class PointsHistory extends Model
{
    public const UPDATED_AT = null;

    protected $connection = 'mongodb';

    protected $table = 'points_history';

    protected $guarded = ['*'];

    protected function casts(): array
    {
        return [
            'user_id' => ObjectId::class,
            'source_id' => ObjectId::class,
            'note_id' => NullableObjectId::class,
            'request_id' => NullableObjectId::class,
            'rating_id' => NullableObjectId::class,
            'subject_id' => NullableObjectId::class,
            'department_id' => NullableObjectId::class,
            'points' => 'integer',
            'created_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::updating(function (): void {
            throw new RuntimeException('Points history is append-only.');
        });

        static::deleting(function (): void {
            throw new RuntimeException('Points history is append-only.');
        });
    }

    public function save(array $options = [])
    {
        if ($this->exists) {
            throw new RuntimeException('Points history is append-only.');
        }

        return parent::save($options);
    }

    public function update(array $attributes = [], array $options = [])
    {
        throw new RuntimeException('Points history is append-only.');
    }

    public function delete()
    {
        throw new RuntimeException('Points history is append-only.');
    }

    public function forceDelete()
    {
        throw new RuntimeException('Points history is append-only.');
    }
}
