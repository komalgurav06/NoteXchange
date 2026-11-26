<?php

namespace App\Http\Requests\Request;

use Illuminate\Foundation\Http\FormRequest;

class FulfillRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'note_id' => ['required', 'string'],
        ];
    }
}
