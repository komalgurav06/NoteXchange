<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\RemoveRequestRequest;
use App\Http\Resources\Request\NoteRequestResource;
use App\Models\NoteRequest;
use App\Models\Notification;
use App\Services\AuditLogger;
use App\Services\PointsHook;
use App\Services\PointsService;
use Illuminate\Http\JsonResponse;
use MongoDB\BSON\ObjectId;

class NoteRequestController extends Controller
{
    private const REQUEST_RELATIONS = ['requester', 'fulfilledNote', 'department', 'semester', 'subject'];

    public function __construct(private readonly PointsService $points) {}

    public function remove(RemoveRequestRequest $request, string $id, AuditLogger $audit): JsonResponse
    {
        $user = $request->user();
        if (! $user || ($user->role ?? null) !== 'super_admin') {
            return response()->json(['message' => 'Forbidden'], 403);
        }

        try {
            $objId = new ObjectId($id);
        } catch (\Throwable $e) {
            return response()->json(['message' => 'Not Found'], 404);
        }

        $noteRequest = NoteRequest::find($objId);
        if (! $noteRequest) {
            return response()->json(['message' => 'Not Found'], 404);
        }
        if (($noteRequest->status ?? null) === 'removed') {
            return response()->json(['message' => 'Conflict'], 409);
        }

        $before = [
            'status' => $noteRequest->status ?? null,
        ];

        $noteRequest->status = 'removed';
        $noteRequest->removed_by = new ObjectId((string) $user->id);
        $noteRequest->removal_reason = (string) $request->reason;
        $noteRequest->save();

        $audit->record($user, 'request_removed', 'request', $objId, $before, ['status' => 'removed'], $request);

        if (! empty($noteRequest->requester_id)) {
            $dedupeKey = 'request_removed:'.(string) $objId;

            Notification::updateOrCreate(
                ['dedupe_key' => $dedupeKey],
                [
                    'user_id' => new ObjectId((string) $noteRequest->requester_id),
                    'type' => 'request_removed',
                    'title' => 'Request removed',
                    'body' => 'Your note request has been removed.',
                    'data' => [
                        'request_id' => (string) $objId,
                    ],
                ],
            );
        }

        $noteRequest->loadMissing(self::REQUEST_RELATIONS);

        PointsHook::run(fn () => $this->points->reverseForRequest($noteRequest));

        return response()->json(['data' => new NoteRequestResource($noteRequest)], 200);
    }
}
