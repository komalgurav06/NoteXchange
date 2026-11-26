<?php

namespace App\Http\Resources\Request;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class NoteRequestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $user = $request->user();

        $data = [
            'id' => (string) $this->_id,
            'topic' => $this->topic,
            'description' => $this->description,
            'department' => $this->relationLoaded('department') ? $this->departmentPayload($this->department) : null,
            'semester' => $this->relationLoaded('semester') ? $this->semesterPayload($this->semester) : null,
            'subject' => $this->relationLoaded('subject') ? $this->subjectPayload($this->subject) : null,
            'status' => $this->status,
            'upvote_count' => (int) ($this->upvote_count ?? 0),
            'my_upvoted' => (bool) ($this->my_upvoted ?? false),
            'is_mine' => $user !== null && $this->requester_id !== null
                && (string) $this->requester_id === (string) $user->getKey(),
            'requester' => $this->relationLoaded('requester') ? $this->requesterPayload($this->requester) : null,
            'fulfilled_at' => $this->fulfilled_at,
            'created_at' => $this->created_at,
        ];

        $fulfilledNote = $this->fulfilledNotePayload();
        if ($fulfilledNote !== null) {
            $data['fulfilled_note'] = $fulfilledNote;
        }

        if ($user !== null && $user->role === 'super_admin' && isset($this->removal_reason)) {
            $data['removal_reason'] = $this->removal_reason;
        }

        return $data;
    }

    private function departmentPayload($department): ?array
    {
        if ($department === null) {
            return null;
        }

        return [
            'id' => (string) $department->id,
            'code' => $department->code,
            'name' => $department->name,
        ];
    }

    private function semesterPayload($semester): ?array
    {
        if ($semester === null) {
            return null;
        }

        return [
            'id' => (string) $semester->id,
            'number' => $semester->number,
            'label' => $semester->label,
        ];
    }

    private function subjectPayload($subject): ?array
    {
        if ($subject === null) {
            return null;
        }

        return [
            'id' => (string) $subject->id,
            'code' => $subject->code,
            'name' => $subject->name,
        ];
    }

    private function requesterPayload($requester): ?array
    {
        if ($requester === null) {
            return null;
        }

        return [
            'id' => (string) $requester->id,
            'name' => $requester->name,
        ];
    }

    private function fulfilledNotePayload(): ?array
    {
        if (($this->status ?? null) !== 'fulfilled' || ! $this->relationLoaded('fulfilledNote')) {
            return null;
        }

        $note = $this->fulfilledNote;
        if ($note === null || ($note->status ?? null) !== 'published') {
            return null;
        }

        return [
            'id' => (string) $note->id,
            'title' => $note->title,
        ];
    }
}
