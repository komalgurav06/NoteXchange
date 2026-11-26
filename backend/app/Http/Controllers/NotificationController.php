<?php

namespace App\Http\Controllers;

use App\Http\Requests\Notification\IndexNotificationsRequest;
use App\Http\Resources\Notification\NotificationResource;
use App\Models\Notification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use MongoDB\BSON\ObjectId;
use Throwable;

class NotificationController extends Controller
{
    public function index(IndexNotificationsRequest $request): JsonResponse
    {
        $notifications = Notification::query()
            ->where('user_id', new ObjectId((string) $request->user()->getKey()))
            ->when(
                $request->validated('unread') === '1',
                fn ($query) => $query->whereNull('read_at'),
            )
            ->when(
                $request->validated('unread') === '0',
                fn ($query) => $query->whereNotNull('read_at'),
            )
            ->orderBy('created_at', 'desc')
            ->orderBy('_id', 'desc')
            ->paginate(20);

        $data = collect($notifications->items())
            ->map(fn (Notification $notification): array => (new NotificationResource($notification))->resolve($request))
            ->all();

        return response()->json([
            'data' => $data,
            'meta' => [
                'current_page' => $notifications->currentPage(),
                'per_page' => $notifications->perPage(),
                'total' => $notifications->total(),
                'last_page' => $notifications->lastPage(),
            ],
        ]);
    }

    public function unreadCount(Request $request): JsonResponse
    {
        $count = Notification::where('user_id', new ObjectId((string) $request->user()->getKey()))
            ->whereNull('read_at')
            ->count();

        return response()->json(['unread_count' => $count]);
    }

    public function read(Request $request, string $id): JsonResponse
    {
        $userObjectId = new ObjectId((string) $request->user()->getKey());

        try {
            $objectId = new ObjectId($id);
        } catch (Throwable) {
            return response()->json(['message' => 'Not Found'], 404);
        }

        Notification::where('_id', $objectId)
            ->where('user_id', $userObjectId)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        $notification = Notification::where('_id', $objectId)
            ->where('user_id', $userObjectId)
            ->first();

        if ($notification === null) {
            return response()->json(['message' => 'Not Found'], 404);
        }

        return response()->json([
            'data' => (new NotificationResource($notification))->resolve($request),
        ]);
    }

    public function readAll(Request $request): JsonResponse
    {
        $updated = Notification::where('user_id', new ObjectId((string) $request->user()->getKey()))
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return response()->json(['updated' => $updated]);
    }
}
