<?php

namespace App\Http\Controllers;

use App\Http\Requests\Subject\SuggestSubjectRequest;
use App\Http\Resources\SubjectResource;
use App\Models\Subject;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use MongoDB\BSON\ObjectId;

class SubjectController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'department_id' => ['nullable', 'string', 'regex:/^[a-f0-9]{24}$/i'],
            'semester_id' => ['nullable', 'string', 'regex:/^[a-f0-9]{24}$/i'],
        ]);

        $subjects = Subject::query()
            ->where('is_active', true)
            ->when(
                isset($validated['department_id']),
                fn ($query) => $query->where('department_id', new ObjectId($validated['department_id'])),
            )
            ->when(
                isset($validated['semester_id']),
                fn ($query) => $query->where('semester_id', new ObjectId($validated['semester_id'])),
            )
            ->orderBy('code')
            ->get();

        return response()->json([
            'data' => SubjectResource::collection($subjects)->resolve($request),
        ]);
    }

    public function suggest(SuggestSubjectRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $departmentId = new ObjectId($validated['department_id']);
        $semesterId = new ObjectId($validated['semester_id']);

        $active = Subject::where('department_id', $departmentId)
            ->where('semester_id', $semesterId)
            ->where('is_active', true)
            ->where('name', 'like', $validated['name'])
            ->first();

        if ($active !== null) {
            return response()->json([
                'message' => 'An active subject with this name already exists.',
                'subject' => [
                    'id' => (string) $active->id,
                    'name' => $active->name,
                ],
            ], 409);
        }

        $pending = Subject::where('department_id', $departmentId)
            ->where('semester_id', $semesterId)
            ->where('suggestion_status', 'pending')
            ->where('name', 'like', $validated['name'])
            ->exists();

        if ($pending) {
            return response()->json([
                'message' => 'A suggestion for this subject is already pending.',
            ], 409);
        }

        $subject = new Subject;
        $subject->fill([
            'department_id' => $departmentId,
            'semester_id' => $semesterId,
            'code' => $this->generateSuggestionCode(),
            'name' => $validated['name'],
            'is_active' => false,
        ]);
        $subject->forceFill([
            'suggested_by' => new ObjectId((string) $request->user()->getKey()),
            'suggestion_status' => 'pending',
        ]);
        $subject->save();

        return response()->json([
            'data' => [
                'id' => (string) $subject->id,
                'name' => $subject->name,
                'department_id' => (string) $subject->department_id,
                'semester_id' => (string) $subject->semester_id,
                'suggestion_status' => $subject->suggestion_status,
            ],
        ], 201);
    }

    private function generateSuggestionCode(): string
    {
        do {
            $code = 'SUGG-'.Str::upper(Str::random(6));
        } while (Subject::where('code', $code)->exists());

        return $code;
    }
}
