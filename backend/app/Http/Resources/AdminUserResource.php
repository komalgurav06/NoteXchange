<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AdminUserResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'enrollment_number' => $this->enrollment_number,
            'department' => $this->department === null ? null : [
                'id' => (string) $this->department->id,
                'code' => $this->department->code,
                'name' => $this->department->name,
            ],
            'semester' => $this->semester === null ? null : [
                'id' => (string) $this->semester->id,
                'number' => $this->semester->number,
                'label' => $this->semester->label,
            ],
            'status' => $this->status,
            'created_at' => $this->created_at?->toISOString(),
            'rejection_reason' => $this->rejection_reason,
            'suspension_reason' => $this->suspension_reason,
            'has_id_card' => $this->id_card_public_id !== null,
        ];
    }
}
