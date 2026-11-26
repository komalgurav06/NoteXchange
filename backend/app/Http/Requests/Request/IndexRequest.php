<?php

namespace App\Http\Requests\Request;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class IndexRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'department_id' => ['nullable', 'string', 'regex:/^[a-f0-9]{24}$/i'],
            'semester_id' => ['nullable', 'string', 'regex:/^[a-f0-9]{24}$/i'],
            'subject_id' => ['nullable', 'string', 'regex:/^[a-f0-9]{24}$/i'],
            'status' => ['nullable', 'string', Rule::in(['open', 'fulfilled', 'closed', 'removed'])],
            'sort' => ['nullable', 'string', Rule::in(['newest', 'upvotes'])],
            'page' => ['nullable', 'integer', 'min:1'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }
}
