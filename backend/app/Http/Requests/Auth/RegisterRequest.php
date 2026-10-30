<?php

namespace App\Http\Requests\Auth;

use App\Models\Department;
use App\Models\Semester;
use App\Models\User;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;
use MongoDB\BSON\ObjectId;

class RegisterRequest extends FormRequest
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
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', Rule::unique(User::class, 'email')],
            'enrollment_number' => [
                'required',
                'string',
                'max:30',
                'regex:/^[A-Z0-9-]+$/i',
                Rule::unique(User::class, 'enrollment_number'),
            ],
            'password' => ['required', 'string', 'min:10', 'confirmed'],
            'department_id' => [
                'required',
                'string',
                function (string $attribute, mixed $value, Closure $fail): void {
                    $departmentId = $this->toObjectId($value);

                    if ($departmentId === null || ! Department::whereKey($departmentId)->where('is_active', true)->exists()) {
                        $fail('The selected department is invalid.');
                    }
                },
            ],
            'semester_id' => [
                'required',
                'string',
                function (string $attribute, mixed $value, Closure $fail): void {
                    $semesterId = $this->toObjectId($value);
                    $departmentId = $this->toObjectId($this->input('department_id'));

                    if (
                        $semesterId === null
                        || $departmentId === null
                        || ! Semester::whereKey($semesterId)
                            ->where('department_id', $departmentId)
                            ->where('is_active', true)
                            ->exists()
                    ) {
                        $fail('The selected semester is invalid for the selected department.');
                    }
                },
            ],
            'id_card' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png', 'max:3072'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if ($validator->errors()->has('id_card')) {
                return;
            }

            $file = $this->file('id_card');

            if ($file === null) {
                return;
            }

            $path = $file->getRealPath();
            $image = $path === false ? false : @getimagesize($path);

            if ($image === false || ! in_array($image[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG], true)) {
                $validator->errors()->add('id_card', 'The ID card must be a valid JPG or PNG image.');
            }
        });
    }

    protected function prepareForValidation(): void
    {
        $normalized = [];

        if (is_string($this->input('name'))) {
            $normalized['name'] = trim($this->input('name'));
        }

        if (is_string($this->input('email'))) {
            $normalized['email'] = strtolower(trim($this->input('email')));
        }

        if (is_string($this->input('enrollment_number'))) {
            $normalized['enrollment_number'] = strtoupper(trim($this->input('enrollment_number')));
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
