<?php

namespace App\Models;

use MongoDB\Laravel\Eloquent\Casts\ObjectId;
use MongoDB\Laravel\Eloquent\Model;
use RuntimeException;

class AuditLog extends Model
{
    protected $connection = 'mongodb';

    protected $table = 'audit_logs';

    public const UPDATED_AT = null;

    protected $fillable = [
        'actor_id',
        'actor_role',
        'action',
        'target_type',
        'target_id',
        'before',
        'after',
        'ip_address',
        'user_agent',
    ];

    protected function casts(): array
    {
        return [
            'actor_id' => ObjectId::class,
            'target_id' => ObjectId::class,
            'before' => 'array',
            'after' => 'array',
            'created_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::updating(function (): void {
            throw new RuntimeException('Audit logs are append-only.');
        });

        static::deleting(function (): void {
            throw new RuntimeException('Audit logs are append-only.');
        });
    }

    public function save(array $options = [])
    {
        if ($this->exists) {
            throw new RuntimeException('Audit logs are append-only.');
        }

        return parent::save($options);
    }

    public function update(array $attributes = [], array $options = [])
    {
        throw new RuntimeException('Audit logs are append-only.');
    }

    public function delete()
    {
        throw new RuntimeException('Audit logs are append-only.');
    }

    public function forceDelete()
    {
        throw new RuntimeException('Audit logs are append-only.');
    }
}
