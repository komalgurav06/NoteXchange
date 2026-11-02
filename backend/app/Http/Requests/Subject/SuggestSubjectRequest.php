<?php

namespace App\Http\Requests\Subject;

use App\Models\Department;
use App\Models\Semester;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;
use MongoDB\BSON\ObjectId;

class SuggestSubjectRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'department_id' => ['required', 'string', 'regex:/^[a-f0-9]{24}$/i'],
            'semester_id' => ['required', 'string', 'regex:/^[a-f0-9]{24}$/i'],
            'name' => ['required', 'string', 'min:3', 'max:100'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $departmentId = $this->toObjectId($this->input('department_id'));
            $semesterId = $this->toObjectId($this->input('semester_id'));

            if (
                ! $validator->errors()->has('department_id')
                && ($departmentId === null || ! Department::whereKey($departmentId)->where('is_active', true)->exists())
            ) {
                $validator->errors()->add('department_id', 'The selected department is invalid or inactive.');
            }

            if (
                ! $validator->errors()->has('semester_id')
                && ($semesterId === null || $departmentId === null || ! Semester::whereKey($semesterId)->where('department_id', $departmentId)->exists())
            ) {
                $validator->errors()->add('semester_id', 'The selected semester does not belong to the selected department.');
            }
        });
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('name'))) {
            $this->merge([
                'name' => $this->normalizeName($this->input('name')),
            ]);
        }
    }

    private function normalizeName(string $value): string
    {
        return preg_replace('/\s+/u', ' ', trim($value)) ?? trim($value);
    }

    private function toObjectId(mixed $value): ?ObjectId
    {
        if (! is_string($value) || ! preg_match('/^[a-f0-9]{24}$/i', $value)) {
            return null;
        }

        return new ObjectId($value);
    }
}
