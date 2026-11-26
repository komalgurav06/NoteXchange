<?php

namespace App\Http\Requests\Request;

use App\Models\Subject;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;
use MongoDB\BSON\ObjectId;

class StoreRequest extends FormRequest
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
            'topic' => ['required', 'string', 'min:3', 'max:200'],
            'description' => ['nullable', 'string', 'max:500'],
            'department_id' => ['nullable', 'string', 'regex:/^[a-f0-9]{24}$/i'],
            'semester_id' => ['nullable', 'string', 'regex:/^[a-f0-9]{24}$/i'],
            'subject_id' => ['required', 'string', 'regex:/^[a-f0-9]{24}$/i'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            foreach (['topic', 'description'] as $field) {
                $value = $this->input($field);

                if (is_string($value) && preg_match('/[\x00-\x1F\x7F]/u', $value) === 1) {
                    $validator->errors()->add($field, 'The '.$field.' must not contain control characters.');
                }
            }

            if ($validator->errors()->has('subject_id')) {
                return;
            }

            $subjectId = $this->toObjectId($this->input('subject_id'));
            $subject = $subjectId === null ? null : Subject::whereKey($subjectId)->first();

            if ($subject === null || ! $subject->is_active || ! in_array($subject->suggestion_status, [null, 'approved'], true)) {
                $validator->errors()->add('subject_id', 'The selected subject is invalid or inactive.');
            }
        });
    }

    protected function prepareForValidation(): void
    {
        $normalized = [];

        foreach (['topic', 'description'] as $field) {
            $value = $this->input($field);

            if (! is_string($value)) {
                continue;
            }

            if ($field === 'description') {
                $trimmed = trim($value);
                $normalized[$field] = $trimmed === '' ? null : $trimmed;

                continue;
            }

            $normalized[$field] = preg_replace('/\s+/u', ' ', trim($value)) ?? '';
        }

        $this->merge($normalized);
    }

    private function toObjectId(mixed $value): ?ObjectId
    {
        if (! is_string($value) || ! preg_match('/^[a-f0-9]{24}$/i', $value)) {
            return null;
        }

        return new ObjectId($value);
    }
}
