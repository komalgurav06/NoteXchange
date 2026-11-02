<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AdminSubjectResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'code' => $this->code,
            'name' => $this->name,
            'description' => $this->description,
            'department_id' => (string) $this->department_id,
            'semester_id' => (string) $this->semester_id,
            'is_active' => (bool) $this->is_active,
            'suggested_by' => $this->suggested_by === null ? null : (string) $this->suggested_by,
            'suggestion_status' => $this->suggestion_status,
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
