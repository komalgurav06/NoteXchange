<?php

namespace App\Http\Resources\Leaderboard;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MyLeaderboardResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'points_total' => (int) ($this['points_total'] ?? 0),
            'college_rank' => $this['college_rank'] ?? null,
            'department_rank' => $this['department_rank'] ?? null,
            'badges' => $this['badges'] ?? [],
            'points_by_reason' => $this['points_by_reason'] ?? [],
            'history' => $this['history'] ?? [],
        ];
    }
}
