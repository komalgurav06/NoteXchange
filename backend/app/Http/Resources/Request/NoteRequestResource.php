<?php

namespace App\Http\Resources\Request;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class NoteRequestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $user = $request->user();
        $isAdmin = $user && in_array($user->role ?? null, ['super_admin', 'admin'], true);

        $data = [
            'id' => (string) $this->_id,
            'topic' => $this->topic,
            'description' => $this->description,
            'requester' => $this->whenLoaded('requester', fn () => $this->requester === null ? null : [
                'id' => (string) $this->requester->id,
                'name' => $this->requester->name,
            ]),
            'department_id' => $this->department_id ? (string) $this->department_id : null,
            'semester_id' => $this->semester_id ? (string) $this->semester_id : null,
            'subject_id' => $this->subject_id ? (string) $this->subject_id : null,
            'status' => $this->status,
            'upvote_count' => (int) ($this->upvote_count ?? 0),
            'fulfilled_note_id' => $this->fulfilled_note_id ? (string) $this->fulfilled_note_id : null,
            'fulfilled_by' => $this->fulfilled_by ? (string) $this->fulfilled_by : null,
            'fulfilled_at' => $this->fulfilled_at,
            'closed_at' => $this->closed_at,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];

        if ($this->relationLoaded('fulfilledNote') && $this->fulfilledNote !== null && ($this->fulfilledNote->status ?? null) === 'published') {
            $data['fulfilled_note'] = [
                'id' => (string) $this->fulfilledNote->id,
                'title' => $this->fulfilledNote->title,
            ];
        }

        if ($isAdmin) {
            if (isset($this->removed_by)) {
                $data['removed_by'] = (string) $this->removed_by;
            }
            if (isset($this->removal_reason)) {
                $data['removal_reason'] = $this->removal_reason;
            }
        }

        if (isset($this->my_upvoted)) {
            $data['my_upvoted'] = (bool) $this->my_upvoted;
        }

        return $data;
    }
}
