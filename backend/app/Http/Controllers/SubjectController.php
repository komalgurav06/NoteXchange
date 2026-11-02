<?php

namespace App\Http\Controllers;

use App\Http\Resources\SubjectResource;
use App\Models\Subject;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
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
}
