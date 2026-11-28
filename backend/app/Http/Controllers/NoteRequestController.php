<?php

namespace App\Http\Controllers;

use App\Http\Requests\Request\FulfillRequest;
use App\Http\Requests\Request\IndexRequest;
use App\Http\Requests\Request\StoreRequest;
use App\Http\Resources\Request\NoteRequestResource;
use App\Models\Note;
use App\Models\NoteRequest;
use App\Models\Notification;
use App\Models\RequestUpvote;
use App\Models\Subject;
use App\Services\PointsHook;
use App\Services\PointsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\RateLimiter;
use MongoDB\BSON\ObjectId;

class NoteRequestController extends Controller
{
    private const REQUEST_RELATIONS = ['requester', 'fulfilledNote', 'department', 'semester', 'subject'];

    public function __construct(private readonly PointsService $points) {}

    public function index(IndexRequest $request): JsonResponse
    {
        $query = NoteRequest::with(self::REQUEST_RELATIONS);

        if (! $this->isPrivileged($request)) {
            $query->where('status', '!=', 'removed');
        }

        if ($request->filled('department_id') && ! is_array($request->department_id)) {
            try {
                $query->where('department_id', new ObjectId((string) $request->department_id));
            } catch (\Throwable $e) {
                return response()->json(['message' => 'Not Found'], 404);
            }
        }
        if ($request->filled('semester_id') && ! is_array($request->semester_id)) {
            try {
                $query->where('semester_id', new ObjectId((string) $request->semester_id));
            } catch (\Throwable $e) {
                return response()->json(['message' => 'Not Found'], 404);
            }
        }
        if ($request->filled('subject_id') && ! is_array($request->subject_id)) {
            try {
                $query->where('subject_id', new ObjectId((string) $request->subject_id));
            } catch (\Throwable $e) {
                return response()->json(['message' => 'Not Found'], 404);
            }
        }
        $status = $request->filled('status') ? (string) $request->status : 'open';
        $query->where('status', $status);

        $sort = $request->input('sort', 'newest');
        if ($sort === 'upvotes') {
            $query->orderBy('upvote_count', 'desc')->orderBy('_id', 'desc');
        } else {
            $query->orderBy('created_at', 'desc');
        }

        $limit = (int) $request->input('limit', 20);
        if ($limit < 1) {
            $limit = 20;
        }
        if ($limit > 100) {
            $limit = 100;
        }
        $page = (int) $request->input('page', 1);
        if ($page < 1) {
            $page = 1;
        }

        $paginator = $query->paginate($limit, ['*'], 'page', $page);
        $items = collect($paginator->items());
        $user = $request->user();

        if ($user && $items->isNotEmpty()) {
            $ids = $items->pluck('_id')->map(function ($id) {
                return new ObjectId((string) $id);
            })->all();
            $upvoted = RequestUpvote::whereIn('request_id', $ids)->where('user_id', new ObjectId((string) $user->id))->pluck('request_id')->map(function ($id) {
                return (string) $id;
            })->all();
            $map = array_flip($upvoted);
            $items = $items->map(function ($item) use ($map) {
                $item->my_upvoted = isset($map[(string) $item->_id]);

                return $item;
            });
        }

        return response()->json([
            'data' => NoteRequestResource::collection($items),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function my(IndexRequest $request): JsonResponse
    {
        $user = $request->user();
        $query = NoteRequest::with(self::REQUEST_RELATIONS)
            ->where('requester_id', new ObjectId((string) $user->id));

        if (! $this->isPrivileged($request)) {
            $query->where('status', '!=', 'removed');
        }

        $sort = $request->input('sort', 'newest');
        if ($sort === 'upvotes') {
            $query->orderBy('upvote_count', 'desc')->orderBy('_id', 'desc');
        } else {
            $query->orderBy('created_at', 'desc');
        }

        $limit = (int) $request->input('limit', 20);
        if ($limit < 1) {
            $limit = 20;
        }
        if ($limit > 100) {
            $limit = 100;
        }
        $page = (int) $request->input('page', 1);
        if ($page < 1) {
            $page = 1;
        }

        $paginator = $query->paginate($limit, ['*'], 'page', $page);
        $items = collect($paginator->items());

        if ($user && $items->isNotEmpty()) {
            $ids = $items->pluck('_id')->map(function ($id) {
                return new ObjectId((string) $id);
            })->all();
            $upvoted = RequestUpvote::whereIn('request_id', $ids)->where('user_id', new ObjectId((string) $user->id))->pluck('request_id')->map(function ($id) {
                return (string) $id;
            })->all();
            $map = array_flip($upvoted);
            $items = $items->map(function ($item) use ($map) {
                $item->my_upvoted = isset($map[(string) $item->_id]);

                return $item;
            });
        }

        return response()->json([
            'data' => NoteRequestResource::collection($items),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function myUpvoted(IndexRequest $request): JsonResponse
    {
        $user = $request->user();
        $userId = new ObjectId((string) $user->id);
        $upvoteDocs = RequestUpvote::where('user_id', $userId)->orderBy('created_at', 'desc')->get(['request_id']);

        $requestIds = $upvoteDocs->pluck('request_id')->filter()->map(function ($id) {
            return new ObjectId((string) $id);
        })->all();

        if (empty($requestIds)) {
            return response()->json([
                'data' => [],
                'meta' => [
                    'current_page' => 1,
                    'last_page' => 1,
                    'per_page' => 20,
                    'total' => 0,
                ],
            ]);
        }

        $query = NoteRequest::with(self::REQUEST_RELATIONS)
            ->whereIn('_id', $requestIds);

        if (! $this->isPrivileged($request)) {
            $query->where('status', '!=', 'removed');
        }

        $limit = (int) $request->input('limit', 20);
        if ($limit < 1) {
            $limit = 20;
        }
        if ($limit > 100) {
            $limit = 100;
        }
        $page = (int) $request->input('page', 1);
        if ($page < 1) {
            $page = 1;
        }

        $paginator = $query->paginate($limit, ['*'], 'page', $page);
        $items = collect($paginator->items());

        $items = $items->map(function ($item) {
            $item->my_upvoted = true;

            return $item;
        });

        return response()->json([
            'data' => NoteRequestResource::collection($items),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        try {
            $objId = new ObjectId($id);
        } catch (\Throwable $e) {
            return response()->json(['message' => 'Not Found'], 404);
        }
        $req = NoteRequest::find($objId);
        if (! $req) {
            return response()->json(['message' => 'Not Found'], 404);
        }
        if (($req->status ?? null) === 'removed' && ! $this->isPrivileged($request)) {
            return response()->json(['message' => 'Not Found'], 404);
        }
        $req->loadMissing(self::REQUEST_RELATIONS);
        $user = $request->user();
        if ($user) {
            $upvoted = RequestUpvote::where('request_id', $objId)->where('user_id', new ObjectId((string) $user->id))->exists();
            $req->my_upvoted = $upvoted;
        }

        return response()->json(['data' => new NoteRequestResource($req)]);
    }

    public function store(StoreRequest $request): JsonResponse
    {
        $user = $request->user();

        try {
            $subjId = new ObjectId((string) $request->subject_id);
        } catch (\Throwable $e) {
            return response()->json(['message' => 'Unprocessable Entity'], 422);
        }

        $subject = Subject::whereKey($subjId)->first();
        if ($subject === null || ! $subject->is_active || ! in_array($subject->suggestion_status, [null, 'approved'], true)) {
            return response()->json(['message' => 'Unprocessable Entity'], 422);
        }

        $topic = (string) $request->topic;
        $normalizedTopic = mb_strtolower(preg_replace("/\s+/u", ' ', trim($topic)) ?? '');

        $duplicate = NoteRequest::where('subject_id', $subjId)
            ->where('status', 'open')
            ->where('topic_normalized', $normalizedTopic)
            ->first();
        if ($duplicate !== null) {
            return response()->json([
                'message' => 'An open request for this topic already exists.',
                'existing_id' => (string) $duplicate->_id,
                'topic' => $topic,
            ], 409);
        }

        $key = 'requests:store:'.$user->id.':'.Carbon::now()->format('Ymd');
        $dailyLimit = (int) config('services.requests_per_day', 5);
        if (RateLimiter::tooManyAttempts($key, $dailyLimit)) {
            return response()->json(['message' => 'Too Many Requests'], 429);
        }
        RateLimiter::hit($key, 86400);

        $description = $request->input('description');

        $noteRequest = new NoteRequest;
        $noteRequest->topic = $topic;
        $noteRequest->topic_normalized = $normalizedTopic;
        $noteRequest->description = is_string($description) && $description !== '' ? $description : null;
        $noteRequest->requester_id = new ObjectId((string) $user->id);
        $noteRequest->department_id = new ObjectId((string) $subject->department_id);
        $noteRequest->semester_id = new ObjectId((string) $subject->semester_id);
        $noteRequest->subject_id = $subjId;
        $noteRequest->status = 'open';
        $noteRequest->upvote_count = 0;
        $noteRequest->save();
        $noteRequest->loadMissing(self::REQUEST_RELATIONS);

        return response()->json(['data' => new NoteRequestResource($noteRequest)], 201);
    }

    public function upvote(Request $request, string $id): JsonResponse
    {
        try {
            $objId = new ObjectId($id);
        } catch (\Throwable $e) {
            return response()->json(['message' => 'Not Found'], 404);
        }
        $noteRequest = NoteRequest::find($objId);
        if (! $noteRequest) {
            return response()->json(['message' => 'Not Found'], 404);
        }
        if (($noteRequest->status ?? null) !== 'open') {
            return response()->json(['message' => 'Forbidden'], 403);
        }
        $user = $request->user();
        if ((string) $noteRequest->requester_id === (string) $user->id) {
            return response()->json(['message' => 'Forbidden'], 403);
        }

        $userId = new ObjectId((string) $user->id);
        $alreadyUpvoted = RequestUpvote::where('request_id', $objId)
            ->where('user_id', $userId)
            ->exists();

        if (! $alreadyUpvoted) {
            try {
                RequestUpvote::create([
                    'request_id' => $objId,
                    'user_id' => $userId,
                ]);
                NoteRequest::where('_id', $objId)->increment('upvote_count', 1);
            } catch (\Throwable $e) {
            }
        }

        $noteRequest = NoteRequest::find($objId);

        $noteRequest->loadMissing(self::REQUEST_RELATIONS);

        if ($user) {
            $upvoted = RequestUpvote::where('request_id', $objId)->where('user_id', $userId)->exists();
            $noteRequest->my_upvoted = $upvoted;
        }

        return response()->json(['data' => new NoteRequestResource($noteRequest)], 200);
    }

    public function removeUpvote(Request $request, string $id): JsonResponse
    {
        try {
            $objId = new ObjectId($id);
        } catch (\Throwable $e) {
            return response()->json(['message' => 'Not Found'], 404);
        }
        $noteRequest = NoteRequest::find($objId);
        if (! $noteRequest) {
            return response()->json(['message' => 'Not Found'], 404);
        }
        if (($noteRequest->status ?? null) !== 'open') {
            return response()->json(['message' => 'Forbidden'], 403);
        }

        $user = $request->user();
        $userId = new ObjectId((string) $user->id);
        $deleted = RequestUpvote::where('request_id', $objId)->where('user_id', $userId)->delete();

        if ($deleted > 0) {
            $current = (int) ($noteRequest->upvote_count ?? 0);
            if ($current > 0) {
                NoteRequest::where('_id', $objId)->update(['upvote_count' => $current - 1]);
            } else {
                NoteRequest::where('_id', $objId)->update(['upvote_count' => 0]);
            }
            $noteRequest = NoteRequest::find($objId);
        } else {
            return response()->json(['message' => 'Not Found'], 404);
        }

        $noteRequest->loadMissing(self::REQUEST_RELATIONS);

        if ($user) {
            $upvoted = RequestUpvote::where('request_id', $objId)->where('user_id', $userId)->exists();
            $noteRequest->my_upvoted = $upvoted;
        }

        return response()->json(['data' => new NoteRequestResource($noteRequest)], 200);
    }

    public function fulfill(FulfillRequest $request, string $id): JsonResponse
    {
        try {
            $reqId = new ObjectId($id);
        } catch (\Throwable $e) {
            return response()->json(['message' => 'Not Found'], 404);
        }
        $noteRequest = NoteRequest::find($reqId);
        if (! $noteRequest) {
            return response()->json(['message' => 'Not Found'], 404);
        }
        if ((string) $noteRequest->requester_id === (string) $request->user()->id) {
            return response()->json(['message' => 'Forbidden'], 403);
        }

        try {
            $noteId = new ObjectId((string) $request->note_id);
        } catch (\Throwable $e) {
            return response()->json(['message' => 'Not Found'], 404);
        }

        $note = Note::find($noteId);
        if (! $note) {
            return response()->json(['message' => 'Not Found'], 404);
        }
        if (($note->status ?? null) !== 'published') {
            return response()->json(['message' => 'Forbidden'], 403);
        }
        if ((string) $note->uploader_id !== (string) $request->user()->id) {
            return response()->json(['message' => 'Forbidden'], 403);
        }
        if ((string) $note->subject_id !== (string) $noteRequest->subject_id) {
            return response()->json(['message' => 'Forbidden'], 403);
        }
        if ($note->created_at && $noteRequest->created_at && $note->created_at <= $noteRequest->created_at) {
            return response()->json(['message' => 'Forbidden'], 403);
        }

        $updated = NoteRequest::where('_id', $reqId)
            ->where('status', 'open')
            ->update([
                'status' => 'fulfilled',
                'fulfilled_note_id' => $noteId,
                'fulfilled_by' => new ObjectId((string) $request->user()->id),
                'fulfilled_at' => Carbon::now(),
            ]);

        if (! $updated) {
            return response()->json(['message' => 'Conflict'], 409);
        }

        $noteRequest = NoteRequest::find($reqId);
        $dedupeKey = 'request_fulfilled:'.(string) $reqId;

        $existing = Notification::where('user_id', new ObjectId((string) $noteRequest->requester_id))
            ->where('type', 'request_fulfilled')
            ->where('dedupe_key', $dedupeKey)
            ->first();
        if (! $existing) {
            Notification::create([
                'user_id' => new ObjectId((string) $noteRequest->requester_id),
                'type' => 'request_fulfilled',
                'title' => 'Request fulfilled',
                'body' => 'Your note request has been fulfilled.',
                'data' => [
                    'request_id' => (string) $reqId,
                    'note_id' => (string) $noteId,
                ],
                'dedupe_key' => $dedupeKey,
            ]);
        }

        $noteRequest->loadMissing(self::REQUEST_RELATIONS);

        PointsHook::run(fn () => $this->points->awardRequestFulfilled($noteRequest, $note, $request->user()));

        if ($request->user()) {
            $upvoted = RequestUpvote::where('request_id', $reqId)->where('user_id', new ObjectId((string) $request->user()->id))->exists();
            $noteRequest->my_upvoted = $upvoted;
        }

        return response()->json(['data' => new NoteRequestResource($noteRequest)], 200);
    }

    public function close(Request $request, string $id): JsonResponse
    {
        try {
            $objId = new ObjectId($id);
        } catch (\Throwable $e) {
            return response()->json(['message' => 'Not Found'], 404);
        }

        $noteRequest = NoteRequest::find($objId);
        if ($noteRequest === null) {
            return response()->json(['message' => 'Not Found'], 404);
        }
        if ((string) $noteRequest->requester_id !== (string) $request->user()->id) {
            return response()->json(['message' => 'Forbidden'], 403);
        }
        if (($noteRequest->status ?? null) !== 'open') {
            return response()->json(['message' => 'Conflict'], 409);
        }

        $noteRequest->status = 'closed';
        $noteRequest->closed_at = Carbon::now();
        $noteRequest->save();
        $noteRequest->loadMissing(self::REQUEST_RELATIONS);

        return response()->json(['data' => new NoteRequestResource($noteRequest)], 200);
    }

    private function isPrivileged(Request $request): bool
    {
        $user = $request->user();

        return $user !== null && in_array($user->role ?? null, ['super_admin', 'admin'], true);
    }
}
