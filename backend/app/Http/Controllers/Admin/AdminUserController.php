<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\RejectUserRequest;
use App\Http\Requests\Admin\SuspendUserRequest;
use App\Http\Resources\AdminUserResource;
use App\Models\Notification;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\IdCardStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;
use MongoDB\BSON\ObjectId;
use Throwable;

class AdminUserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['nullable', 'string', Rule::in(['pending', 'approved', 'rejected', 'suspended'])],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        $users = User::query()
            ->where('role', 'student')
            ->when(
                isset($validated['status']),
                fn ($query) => $query->where('status', $validated['status']),
            )
            ->with(['department', 'semester'])
            ->orderBy('created_at', 'desc')
            ->paginate(20);

        $data = collect($users->items())
            ->map(fn (User $user): array => (new AdminUserResource($user))->resolve($request))
            ->all();

        return response()->json([
            'data' => $data,
            'meta' => [
                'current_page' => $users->currentPage(),
                'per_page' => $users->perPage(),
                'total' => $users->total(),
                'last_page' => $users->lastPage(),
            ],
        ]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $user = $this->findStudent($id);

        return response()->json([
            'data' => (new AdminUserResource($user))->resolve($request),
        ]);
    }

    public function idCard(Request $request, string $id, IdCardStorage $storage, AuditLogger $audit): Response|JsonResponse
    {
        $user = $this->findStudent($id);

        if ($user->id_card_public_id === null || $user->id_card_mime === null) {
            return response()->json(['message' => 'The ID card is not available.'], 404);
        }

        try {
            $file = $storage->fetch($user->id_card_public_id, $user->id_card_mime);
        } catch (Throwable) {
            return response()->json(['message' => 'The ID card could not be retrieved.'], 500);
        }

        if ($file['bytes'] === '') {
            return response()->json(['message' => 'The ID card could not be retrieved.'], 500);
        }

        $audit->record(
            $request->user(),
            'id_card_viewed',
            'user',
            $id,
        );

        return response($file['bytes'], 200, [
            'Content-Type' => $user->id_card_mime,
            'Cache-Control' => 'no-store, private',
            'X-Content-Type-Options' => 'nosniff',
            'Content-Disposition' => 'inline; filename="id-card"',
        ]);
    }

    public function approve(Request $request, string $id, AuditLogger $audit): JsonResponse
    {
        $this->findStudent($id);

        $actor = $request->user();
        $now = now();

        $updated = User::whereKey(new ObjectId($id))
            ->where('role', 'student')
            ->where('status', 'pending')
            ->update([
                'status' => 'approved',
                'approved_by' => new ObjectId((string) $actor->getKey()),
                'approved_at' => $now,
                'status_changed_at' => $now,
            ]);

        if ($updated === 0) {
            return $this->conflict('The user is not pending approval.');
        }

        $user = $this->loadStudent($id);

        $audit->record($actor, 'user_approved', 'user', $id, [
            'status' => 'pending',
        ], [
            'status' => 'approved',
        ]);

        Notification::create([
            'user_id' => new ObjectId($id),
            'type' => 'registration_approved',
            'title' => 'Registration approved',
            'body' => 'Your registration has been approved. You can now log in.',
            'data' => ['status' => 'approved'],
        ]);

        return response()->json([
            'data' => (new AdminUserResource($user))->resolve($request),
        ]);
    }

    public function reject(RejectUserRequest $request, string $id, AuditLogger $audit): JsonResponse
    {
        $this->findStudent($id);

        $actor = $request->user();
        $reason = trim((string) $request->validated('reason'));
        $now = now();

        $updated = User::whereKey(new ObjectId($id))
            ->where('role', 'student')
            ->where('status', 'pending')
            ->update([
                'status' => 'rejected',
                'rejection_reason' => $reason,
                'rejected_by' => new ObjectId((string) $actor->getKey()),
                'rejected_at' => $now,
                'status_changed_at' => $now,
            ]);

        if ($updated === 0) {
            return $this->conflict('The user is not pending approval.');
        }

        $user = $this->loadStudent($id);

        $audit->record($actor, 'user_rejected', 'user', $id, [
            'status' => 'pending',
        ], [
            'status' => 'rejected',
            'rejection_reason' => $reason,
        ]);

        Notification::create([
            'user_id' => new ObjectId($id),
            'type' => 'registration_rejected',
            'title' => 'Registration rejected',
            'body' => 'Your registration was rejected. Reason: '.$reason,
            'data' => ['status' => 'rejected', 'reason' => $reason],
        ]);

        return response()->json([
            'data' => (new AdminUserResource($user))->resolve($request),
        ]);
    }

    public function suspend(SuspendUserRequest $request, string $id, AuditLogger $audit): JsonResponse
    {
        $actor = $request->user();

        if ((string) $actor->getKey() === $id) {
            return $this->conflict('You cannot suspend your own account.');
        }

        $this->findStudent($id);

        $reason = trim((string) $request->validated('reason'));
        $now = now();

        $updated = User::whereKey(new ObjectId($id))
            ->where('role', 'student')
            ->where('status', 'approved')
            ->update([
                'status' => 'suspended',
                'suspension_reason' => $reason,
                'suspended_by' => new ObjectId((string) $actor->getKey()),
                'suspended_at' => $now,
                'status_changed_at' => $now,
            ]);

        if ($updated === 0) {
            return $this->conflict('The user is not approved.');
        }

        $user = $this->loadStudent($id);

        $audit->record($actor, 'user_suspended', 'user', $id, [
            'status' => 'approved',
        ], [
            'status' => 'suspended',
            'suspension_reason' => $reason,
        ]);

        Notification::create([
            'user_id' => new ObjectId($id),
            'type' => 'user_suspended',
            'title' => 'Account suspended',
            'body' => 'Your account has been suspended. Reason: '.$reason,
            'data' => ['status' => 'suspended', 'reason' => $reason],
        ]);

        return response()->json([
            'data' => (new AdminUserResource($user))->resolve($request),
        ]);
    }

    public function reactivate(Request $request, string $id, AuditLogger $audit): JsonResponse
    {
        $this->findStudent($id);

        $actor = $request->user();
        $now = now();

        $updated = User::whereKey(new ObjectId($id))
            ->where('role', 'student')
            ->where('status', 'suspended')
            ->update([
                'status' => 'approved',
                'suspension_reason' => null,
                'suspended_by' => null,
                'suspended_at' => null,
                'status_changed_at' => $now,
            ]);

        if ($updated === 0) {
            return $this->conflict('The user is not suspended.');
        }

        $user = $this->loadStudent($id);

        $audit->record($actor, 'user_reactivated', 'user', $id, [
            'status' => 'suspended',
        ], [
            'status' => 'approved',
        ]);

        return response()->json([
            'data' => (new AdminUserResource($user))->resolve($request),
        ]);
    }

    private function findStudent(string $id): User
    {
        $user = User::with(['department', 'semester'])
            ->whereKey(new ObjectId($id))
            ->where('role', 'student')
            ->first();

        abort_if($user === null, 404, 'User not found.');

        return $user;
    }

    private function loadStudent(string $id): User
    {
        return User::with(['department', 'semester'])
            ->whereKey(new ObjectId($id))
            ->firstOrFail();
    }

    private function conflict(string $message): JsonResponse
    {
        return response()->json(['message' => $message], 409);
    }
}
