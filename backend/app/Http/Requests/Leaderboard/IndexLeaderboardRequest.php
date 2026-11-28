<?php

namespace App\Http\Requests\Leaderboard;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class IndexLeaderboardRequest extends FormRequest
{
    private const ALLOWED = ['scope', 'department_id', 'subject_id', 'period', 'page'];

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'scope' => ['sometimes', 'string', Rule::in(['college', 'department', 'subject'])],
            'department_id' => ['sometimes', 'string', 'regex:/^[a-f0-9]{24}$/i'],
            'subject_id' => ['sometimes', 'string', 'regex:/^[a-f0-9]{24}$/i'],
            'period' => ['sometimes', 'string', Rule::in(['all', '30d'])],
            'page' => ['sometimes', 'string', 'regex:/^[0-9]+$/', 'integer', 'min:1', 'max:5'],
        ];
    }

    protected function prepareForValidation(): void
    {
        $query = $this->query;

        foreach ($query->all() as $key => $value) {
            if (! is_string($key) || ! in_array($key, self::ALLOWED, true)) {
                throw ValidationException::withMessages([(string) $key => 'Invalid parameter.']);
            }

            if (! is_string($value) || str_contains($key, '[') || str_contains($key, ']')) {
                throw ValidationException::withMessages([$key => 'Invalid parameter.']);
            }
        }

        $scope = $query->get('scope', 'college');

        if ($scope === 'department' && ! $query->has('department_id')) {
            throw ValidationException::withMessages(['department_id' => 'The department id is required.']);
        }

        if ($scope === 'subject' && ! $query->has('subject_id')) {
            throw ValidationException::withMessages(['subject_id' => 'The subject id is required.']);
        }

        if (! is_string($scope)) {
            throw ValidationException::withMessages(['scope' => 'Invalid parameter.']);
        }
    }
}
