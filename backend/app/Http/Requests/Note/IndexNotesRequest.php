<?php

namespace App\Http\Requests\Note;

use App\Models\Note;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class IndexNotesRequest extends FormRequest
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
        $objectId = ['nullable', 'string', 'regex:/^[a-f0-9]{24}$/i'];

        return [
            'department_id' => $objectId,
            'semester_id' => $objectId,
            'subject_id' => $objectId,
            'uploader_id' => $objectId,
            'material_type' => ['nullable', 'string', Rule::in(Note::MATERIAL_TYPES)],
            'tag' => ['nullable', 'string', 'max:30'],
            'q' => ['nullable', 'string', 'max:100'],
            'sort' => ['nullable', 'string', Rule::in(['newest', 'downloads', 'rating'])],
            'include_copies' => ['nullable', 'string', Rule::in(['0', '1'])],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }

    protected function prepareForValidation(): void
    {
        foreach ($this->query->all() as $key => $value) {
            if (is_array($value)) {
                throw ValidationException::withMessages([
                    (string) $key => ['The '.$key.' parameter must be a plain string.'],
                ]);
            }
        }

        $normalized = [];

        if (is_string($this->query('tag'))) {
            $normalized['tag'] = strtolower(trim((string) $this->query('tag')));
        }

        if (is_string($this->query('q'))) {
            $normalized['q'] = mb_substr(trim((string) $this->query('q')), 0, 100);
        }

        $this->merge($normalized);
    }
}
