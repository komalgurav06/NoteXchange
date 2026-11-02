<?php

namespace App\Http\Requests\Note;

use App\Models\Note;
use App\Models\Subject;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;
use MongoDB\BSON\ObjectId;

class StoreNoteRequest extends FormRequest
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
            'title' => ['required', 'string', 'min:3', 'max:150'],
            'description' => ['nullable', 'string', 'max:1000'],
            'subject_id' => ['required', 'string', 'regex:/^[a-f0-9]{24}$/i'],
            'material_type' => ['required', 'string', Rule::in(Note::MATERIAL_TYPES)],
            'tags' => ['nullable', 'array', 'max:10'],
            'tags.*' => ['string', 'min:1', 'max:30'],
            'professor_name' => ['nullable', 'string', 'max:100'],
            'academic_year' => [
                'required',
                'string',
                'regex:/^\d{4}-\d{2}$/',
                function (string $attribute, mixed $value, Closure $fail): void {
                    if (! $this->isValidAcademicYear($value)) {
                        $fail('The academic year must be in a format such as 2025-26.');
                    }
                },
            ],
            'file' => ['required', 'file', 'max:15360'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if (! $validator->errors()->has('subject_id')) {
                $subjectId = $this->toObjectId($this->input('subject_id'));

                if ($subjectId === null || ! Subject::whereKey($subjectId)->where('is_active', true)->exists()) {
                    $validator->errors()->add('subject_id', 'The selected subject is invalid or inactive.');
                }
            }

            if ($validator->errors()->has('file')) {
                return;
            }

            $file = $this->file('file');

            if ($file === null) {
                return;
            }

            $path = $file->getRealPath();
            $signature = false;

            if ($path !== false) {
                $handle = @fopen($path, 'rb');

                if ($handle !== false) {
                    $signature = fread($handle, 5);
                    fclose($handle);
                }
            }

            if ($signature !== '%PDF-' || ! in_array($file->getMimeType(), ['application/pdf', 'application/x-pdf'], true)) {
                $validator->errors()->add('file', 'The file must be a valid PDF document.');
            }
        });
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

    private function toObjectId(mixed $value): ?ObjectId
    {
        if (! is_string($value) || ! preg_match('/^[a-f0-9]{24}$/i', $value)) {
            return null;
        }

        return new ObjectId($value);
    }
}
