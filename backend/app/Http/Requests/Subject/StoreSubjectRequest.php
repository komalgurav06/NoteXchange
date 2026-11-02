<?php

namespace App\Http\Requests\Subject;

use App\Models\Department;
use App\Models\Semester;
use App\Models\Subject;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;
use MongoDB\BSON\ObjectId;

class StoreSubjectRequest extends FormRequest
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
            'department_id' => ['required', 'string', 'regex:/^[a-f0-9]{24}$/i'],
            'semester_id' => ['required', 'string', 'regex:/^[a-f0-9]{24}$/i'],
            'code' => ['required', 'string', 'max:30', 'regex:/^[A-Z0-9-]+$/i'],
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:1000'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $departmentId = $this->toObjectId($this->input('department_id'));
            $semesterId = $this->toObjectId($this->input('semester_id'));

            if (! $validator->errors()->has('department_id') && ($departmentId === null || ! Department::whereKey($departmentId)->exists())) {
                $validator->errors()->add('department_id', 'The selected department is invalid.');
            }

            if (
                ! $validator->errors()->has('semester_id')
                && ($semesterId === null || $departmentId === null || ! Semester::whereKey($semesterId)->where('department_id', $departmentId)->exists())
            ) {
                $validator->errors()->add('semester_id', 'The selected semester does not belong to the selected department.');
            }

            if ($validator->errors()->has('code') || $departmentId === null || $semesterId === null) {
                return;
            }

            $exists = Subject::where('department_id', $departmentId)
                ->where('semester_id', $semesterId)
                ->where('code', (string) $this->input('code'))
                ->exists();

            if ($exists) {
                $validator->errors()->add('code', 'A subject with this code already exists for the selected department and semester.');
            }
        });
    }

    protected function prepareForValidation(): void
    {
        $normalized = [];

        if (is_string($this->input('code'))) {
            $normalized['code'] = strtoupper(trim($this->input('code')));
        }

        if (is_string($this->input('name'))) {
            $normalized['name'] = trim($this->input('name'));
        }

        if (is_string($this->input('description'))) {
            $normalized['description'] = trim($this->input('description'));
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
