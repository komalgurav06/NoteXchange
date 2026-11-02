<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\Request;
use MongoDB\BSON\ObjectId;

class AuditLogger
{
    private const STATE_KEYS = [
        'status',
        'reason',
        'rejection_reason',
        'suspension_reason',
        'code',
        'name',
        'description',
        'is_active',
        'suggested_by',
        'suggestion_status',
    ];

    /**
     * @param  array<string, mixed>  $before
     * @param  array<string, mixed>  $after
     */
    public function record(
        ?User $actor,
        string $action,
        string $targetType,
        string|ObjectId|null $targetId = null,
        array $before = [],
        array $after = [],
        ?Request $request = null,
    ): AuditLog {
        $request ??= request();

        return AuditLog::create([
            'actor_id' => $actor === null ? null : new ObjectId((string) $actor->getKey()),
            'actor_role' => $actor?->role,
            'action' => $action,
            'target_type' => $targetType,
            'target_id' => $this->objectId($targetId),
            'before' => $this->safeState($before),
            'after' => $this->safeState($after),
            'ip_address' => $request?->ip(),
            'user_agent' => $request?->userAgent() === null
                ? null
                : mb_substr((string) $request->userAgent(), 0, 500),
        ]);
    }

    /**
     * @param  array<string, mixed>  $state
     * @return array<string, mixed>
     */
    private function safeState(array $state): array
    {
        return array_intersect_key($state, array_flip(self::STATE_KEYS));
    }

    private function objectId(string|ObjectId|null $value): ?ObjectId
    {
        if ($value === null) {
            return null;
        }

        return $value instanceof ObjectId ? $value : new ObjectId($value);
    }
}
