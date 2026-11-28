<?php

namespace App\Http\Resources\Notification;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class NotificationResource extends JsonResource
{
    /**
     * @var array<int, string>
     */
    private const DATA_KEYS = [
        'note_id',
        'comment_id',
        'request_id',
        'subject_id',
        'status',
        'badge_code',
    ];

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $data = is_array($this->data) ? $this->data : [];
        $safe = [];

        foreach (self::DATA_KEYS as $key) {
            if (! array_key_exists($key, $data) || ! is_string($data[$key])) {
                continue;
            }

            $value = $data[$key];

            if ($key === 'status' || $key === 'badge_code') {
                if (preg_match('/^[a-z][a-z_]*$/', $value) !== 1) {
                    continue;
                }
            } elseif (preg_match('/^[a-f0-9]{24}$/i', $value) !== 1) {
                continue;
            }

            $safe[$key] = $value;
        }

        return [
            'id' => (string) $this->id,
            'type' => $this->type,
            'title' => $this->title,
            'body' => $this->body,
            'data' => $safe,
            'read' => $this->read_at !== null,
            'read_at' => $this->read_at?->toISOString(),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
