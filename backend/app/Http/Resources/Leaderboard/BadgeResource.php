<?php

namespace App\Http\Resources\Leaderboard;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class BadgeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'code' => (string) ($this['code'] ?? ''),
            'name' => (string) ($this['name'] ?? ''),
            'description' => (string) ($this['description'] ?? ''),
            'how_to_earn' => (string) ($this['how_to_earn'] ?? ''),
        ];
    }
}
