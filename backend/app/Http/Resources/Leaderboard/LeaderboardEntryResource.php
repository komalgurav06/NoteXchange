<?php

namespace App\Http\Resources\Leaderboard;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class LeaderboardEntryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'rank' => (int) ($this['rank'] ?? 0),
            'user' => [
                'id' => (string) ($this['user_id'] ?? ''),
                'name' => (string) ($this['user_name'] ?? ''),
            ],
            'department' => [
                'code' => $this['department_code'] ?? null,
                'name' => $this['department_name'] ?? null,
            ],
            'points' => (int) ($this['points'] ?? 0),
            'notes_count' => (int) ($this['notes_count'] ?? 0),
            'badges' => $this['badges'] ?? [],
            'is_me' => (bool) ($this['is_me'] ?? false),
        ];
    }
}
