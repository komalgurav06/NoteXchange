<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Subject\ApproveSubjectRequest;
use App\Http\Requests\Subject\RejectSubjectRequest;
use App\Http\Requests\Subject\StoreSubjectRequest;
use App\Http\Requests\Subject\UpdateSubjectRequest;
use App\Http\Resources\AdminSubjectResource;
use App\Models\Notification;
use App\Models\Subject;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use MongoDB\BSON\ObjectId;

class AdminSubjectController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'department_id' => ['nullable', 'string', 'regex:/^[a-f0-9]{24}$/i'],
            'semester_id' => ['nullable', 'string', 'regex:/^[a-f0-9]{24}$/i'],
            'is_active' => ['nullable', 'string', Rule::in(['0', '1'])],
            'suggestion_status' => ['nullable', 'string', Rule::in(['pending', 'approved', 'rejected'])],
            'q' => ['nullable', 'string', 'max:100'],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        $subjects = Subject::query()
            ->when(
                isset($validated['department_id']),
                fn ($query) => $query->where('department_id', new ObjectId($validated['department_id'])),
            )
            ->when(
                isset($validated['semester_id']),
                fn ($query) => $query->where('semester_id', new ObjectId($validated['semester_id'])),
            )
            ->when(
                isset($validated['is_active']),
                fn ($query) => $query->where('is_active', $validated['is_active'] === '1'),
            )
            ->when(
                isset($validated['suggestion_status']),
                fn ($query) => $query->where('suggestion_status', $validated['suggestion_status']),
            )
            ->when(
                isset($validated['q']) && trim($validated['q']) !== '',
                fn ($query) => $query->where(function ($query) use ($validated): void {
                    $term = '%'.mb_substr(trim($validated['q']), 0, 100).'%';
                    $query->where('code', 'like', $term)->orWhere('name', 'like', $term);
                }),
            )
            ->orderBy('code')
            ->paginate(20);

        return response()->json([
            'data' => AdminSubjectResource::collection($subjects->getCollection())->resolve($request),
            'meta' => [
                'current_page' => $subjects->currentPage(),
                'per_page' => $subjects->perPage(),
                'total' => $subjects->total(),
                'last_page' => $subjects->lastPage(),
            ],
        ]);
    }

    public function store(StoreSubjectRequest $request, AuditLogger $audit): JsonResponse
    {
        $validated = $request->validated();

        $subject = new Subject;
        $subject->fill([
            'department_id' => new ObjectId($validated['department_id']),
            'semester_id' => new ObjectId($validated['semester_id']),
            'code' => $validated['code'],
            'name' => $validated['name'],
            'description' => $validated['description'] ?? null,
            'is_active' => true,
        ]);
        $subject->forceFill([
            'created_by' => new ObjectId((string) $request->user()->getKey()),
            'suggested_by' => null,
            'suggestion_status' => null,
        ]);
        $subject->save();

        $audit->record($request->user(), 'master_data_changed', 'subject', (string) $subject->id, [], [
            'code' => $subject->code,
            'name' => $subject->name,
            'description' => $subject->description,
            'is_active' => $subject->is_active,
        ]);

        return response()->json([
            'data' => (new AdminSubjectResource($subject))->resolve($request),
        ], 201);
    }

    public function update(UpdateSubjectRequest $request, string $id, AuditLogger $audit): JsonResponse
    {
        $subject = Subject::whereKey(new ObjectId($id))->first();

        abort_if($subject === null, 404, 'Subject not found.');

        $before = [
            'code' => $subject->code,
            'name' => $subject->name,
            'description' => $subject->description,
            'is_active' => $subject->is_active,
        ];

        $validated = $request->validated();

        if ($validated !== []) {
            $subject->fill($validated);
            $subject->save();
        }

        $audit->record($request->user(), 'master_data_changed', 'subject', $id, $before, [
            'code' => $subject->code,
            'name' => $subject->name,
            'description' => $subject->description,
            'is_active' => $subject->is_active,
        ]);

        return response()->json([
            'data' => (new AdminSubjectResource($subject))->resolve($request),
        ]);
    }

    public function approve(ApproveSubjectRequest $request, string $id, AuditLogger $audit): JsonResponse
    {
        $subject = Subject::whereKey(new ObjectId($id))->first();

        abort_if($subject === null, 404, 'Subject not found.');

        if ($subject->suggestion_status !== 'pending') {
            return $this->conflict('The subject suggestion is not pending.');
        }

        $validated = $request->validated();
        $name = $validated['name'] ?? $subject->name;
        $code = $validated['code'];
        $before = [
            'code' => $subject->code,
            'name' => $subject->name,
            'is_active' => $subject->is_active,
            'suggested_by' => $subject->suggested_by,
            'suggestion_status' => $subject->suggestion_status,
        ];

        $updated = Subject::whereKey(new ObjectId($id))
            ->where('suggestion_status', 'pending')
            ->update([
                'name' => $name,
                'code' => $code,
                'is_active' => true,
                'suggestion_status' => 'approved',
            ]);

        if ($updated === 0) {
            return $this->conflict('The subject suggestion is not pending.');
        }

        $subject->refresh();

        $audit->record($request->user(), 'master_data_changed', 'subject', $id, $before, [
            'code' => $subject->code,
            'name' => $subject->name,
            'is_active' => $subject->is_active,
            'suggested_by' => $subject->suggested_by,
            'suggestion_status' => $subject->suggestion_status,
        ]);

        if ($subject->suggested_by !== null) {
            Notification::create([
                'user_id' => new ObjectId((string) $subject->suggested_by),
                'type' => 'subject_approved',
                'title' => 'Subject suggestion approved',
                'body' => 'Your subject suggestion "'.$subject->name.'" has been approved.',
                'data' => [
                    'subject_id' => (string) $subject->id,
                    'name' => $subject->name,
                    'code' => $subject->code,
                    'status' => 'approved',
                ],
            ]);
        }

        return response()->json([
            'data' => (new AdminSubjectResource($subject))->resolve($request),
        ]);
    }

    public function reject(RejectSubjectRequest $request, string $id, AuditLogger $audit): JsonResponse
    {
        $subject = Subject::whereKey(new ObjectId($id))->first();

        abort_if($subject === null, 404, 'Subject not found.');

        if ($subject->suggestion_status !== 'pending') {
            return $this->conflict('The subject suggestion is not pending.');
        }

        $reason = (string) $request->validated('reason');
        $before = [
            'code' => $subject->code,
            'name' => $subject->name,
            'is_active' => $subject->is_active,
            'suggested_by' => $subject->suggested_by,
            'suggestion_status' => $subject->suggestion_status,
        ];

        $updated = Subject::whereKey(new ObjectId($id))
            ->where('suggestion_status', 'pending')
            ->update([
                'is_active' => false,
                'suggestion_status' => 'rejected',
            ]);

        if ($updated === 0) {
            return $this->conflict('The subject suggestion is not pending.');
        }

        $subject->refresh();

        $audit->record($request->user(), 'master_data_changed', 'subject', $id, $before, [
            'code' => $subject->code,
            'name' => $subject->name,
            'is_active' => $subject->is_active,
            'suggested_by' => $subject->suggested_by,
            'suggestion_status' => $subject->suggestion_status,
            'reason' => $reason,
        ]);

        if ($subject->suggested_by !== null) {
            Notification::create([
                'user_id' => new ObjectId((string) $subject->suggested_by),
                'type' => 'subject_rejected',
                'title' => 'Subject suggestion rejected',
                'body' => 'Your subject suggestion "'.$subject->name.'" was rejected. Reason: '.$reason,
                'data' => [
                    'subject_id' => (string) $subject->id,
                    'name' => $subject->name,
                    'status' => 'rejected',
                    'reason' => $reason,
                ],
            ]);
        }

        return response()->json([
            'data' => (new AdminSubjectResource($subject))->resolve($request),
        ]);
    }

    private function conflict(string $message): JsonResponse
    {
        return response()->json(['message' => $message], 409);
    }
}
