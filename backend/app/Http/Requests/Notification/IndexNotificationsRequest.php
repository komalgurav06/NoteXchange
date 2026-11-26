<?php

namespace App\Http\Requests\Notification;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class IndexNotificationsRequest extends FormRequest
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
            'unread' => ['nullable', 'string', Rule::in(['0', '1'])],
            'page' => ['nullable', 'integer', 'min:1'],
        ];
    }

    protected function prepareForValidation(): void
    {
        foreach ($this->query->all() as $key => $value) {
            $name = (string) $key;

            if (
                is_array($value)
                || str_contains($name, '[')
                || str_contains($name, ']')
                || str_contains($name, '$')
                || ! in_array($name, ['unread', 'page'], true)
            ) {
                throw ValidationException::withMessages([
                    $name => ['The '.$name.' parameter must be a plain scalar.'],
                ]);
            }
        }
    }
}
