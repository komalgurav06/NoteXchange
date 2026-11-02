<?php

namespace App\Http\Requests\Note;

use App\Models\Note;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateNoteRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'title' => ['sometimes', 'required', 'string', 'min:3', 'max:150'],
            'description' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'tags' => ['sometimes', 'nullable', 'array', 'max:10'],
            'tags.*' => ['string', 'min:1', 'max:30'],
            'professor_name' => ['sometimes', 'nullable', 'string', 'max:100'],
            'academic_year' => [
                'sometimes',
                'required',
                'string',
                'regex:/^\d{4}-\d{2}$/',
                function (string $attribute, mixed $value, Closure $fail): void {
                    if (! $this->isValidAcademicYear($value)) {
                        $fail('The academic year must be in a format such as 2025-26.');
                    }
                },
            ],
            'material_type' => ['sometimes', 'required', 'string', Rule::in(Note::MATERIAL_TYPES)],
        ];
    }

    protected function prepareForValidation(): void
    {
        $normalized = [];

        foreach (['title', 'description', 'professor_name', 'academic_year'] as $field) {
            if (is_string($this->input($field))) {
                $normalized[$field] = trim($this->input($field));
            }
        }

        $tags = $this->input('tags');

        if (is_array($tags)) {
            $normalized['tags'] = array_map(
                fn (mixed $tag): mixed => is_string($tag) ? strtolower(trim($tag)) : $tag,
                $tags,
            );
        }

        $this->merge($normalized);
    }

    private function isValidAcademicYear(mixed $value): bool
    {
        if (! is_string($value) || ! preg_match('/^(\d{4})-(\d{2})$/', $value, $matches)) {
            return false;
        }

        $start = (int) $matches[1];
        $end = (int) $matches[2];

        return $start >= 2000 && $start <= 2100 && $end === ($start + 1) % 100;
    }
}
