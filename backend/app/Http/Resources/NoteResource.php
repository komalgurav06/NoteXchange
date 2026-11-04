<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class NoteResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $data = [
            'id' => (string) $this->id,
            'title' => $this->title,
            'description' => $this->description,
            'department' => $this->whenLoaded('department', fn () => $this->department === null ? null : [
                'id' => (string) $this->department->id,
                'code' => $this->department->code,
                'name' => $this->department->name,
            ]),
            'semester' => $this->whenLoaded('semester', fn () => $this->semester === null ? null : [
                'id' => (string) $this->semester->id,
                'number' => $this->semester->number,
                'label' => $this->semester->label,
            ]),
            'subject' => $this->whenLoaded('subject', fn () => $this->subject === null ? null : [
                'id' => (string) $this->subject->id,
                'code' => $this->subject->code,
                'name' => $this->subject->name,
            ]),
            'material_type' => $this->material_type,
            'tags' => $this->tags ?? [],
            'professor_name' => $this->professor_name,
            'academic_year' => $this->academic_year,
            'uploader' => $this->whenLoaded('uploader', fn () => $this->uploader === null ? null : [
                'id' => (string) $this->uploader->id,
                'name' => $this->uploader->name,
            ]),
            'file_size' => (int) $this->file_size,
            'page_count' => $this->page_count === null ? null : (int) $this->page_count,
            'status' => $this->status,
            'download_count' => (int) $this->download_count,
            'view_count' => (int) $this->view_count,
            'comment_count' => (int) $this->comment_count,
            'rating_count' => (int) $this->rating_count,
            'rating_average' => (float) $this->rating_average,
            'created_at' => $this->created_at?->toISOString(),
        ];

        if ($this->duplicate_of_id !== null) {
            $data['is_copy'] = true;
            $data['original'] = $this->whenLoaded('duplicateOf', fn () => $this->duplicateOf === null ? null : [
                'id' => (string) $this->duplicateOf->id,
                'title' => $this->duplicateOf->title,
            ]);
        }

        $copiesCount = $this->resource->getAttribute('copies_count');

        if ($copiesCount !== null) {
            $data['copies_count'] = (int) $copiesCount;
        }

        if (array_key_exists('my_rating', $this->resource->getAttributes())) {
            $myRating = $this->resource->getAttribute('my_rating');
            $data['my_rating'] = $myRating === null ? null : (int) $myRating;
        }

        return $data;
    }
}
