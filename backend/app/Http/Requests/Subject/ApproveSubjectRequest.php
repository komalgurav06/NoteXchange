<?php

namespace App\Http\Requests\Subject;

use App\Models\Subject;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;
use MongoDB\BSON\ObjectId;

class ApproveSubjectRequest extends FormRequest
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
            'name' => ['sometimes', 'required', 'string', 'min:3', 'max:100'],
            'code' => ['required', 'string', 'max:30', 'regex:/^[A-Z0-9-]+$/i'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if ($validator->errors()->has('code')) {
                return;
            }

            $subject = $this->findSubject();

            if ($subject === null || $subject->suggestion_status !== 'pending') {
                return;
            }

            $exists = Subject::where('department_id', new ObjectId((string) $subject->department_id))
                ->where('semester_id', new ObjectId((string) $subject->semester_id))
                ->where('code', (string) $this->input('code'))
                ->whereKeyNot(new ObjectId((string) $subject->id))
                ->exists();

            if ($exists) {
                $validator->errors()->add('code', 'A subject with this code already exists for the selected department and semester.');
            }
        });
    }

    protected function prepareForValidation(): void
    {
        $normalized = [];

        if (is_string($this->input('name'))) {
            $normalized['name'] = preg_replace('/\s+/u', ' ', trim($this->input('name'))) ?? trim($this->input('name'));
        }

        if (is_string($this->input('code'))) {
            $normalized['code'] = strtoupper(trim($this->input('code')));
        }

        $this->merge($normalized);
    }

    private function findSubject(): ?Subject
    {
        $id = $this->route('id');

        if (! is_string($id) || ! preg_match('/^[a-f0-9]{24}$/i', $id)) {
            return null;
        }

        return Subject::whereKey(new ObjectId($id))->first();
    }
}
