<?php

namespace App\Http\Controllers;

use App\Http\Requests\Comment\StoreCommentRequest;
use App\Http\Requests\Comment\UpdateCommentRequest;
use App\Models\Comment;
use App\Models\Note;
use App\Models\Notification;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;
use MongoDB\BSON\ObjectId;
use MongoDB\BSON\UTCDateTime;
use Traversable;

class CommentController extends Controller
{
    private const PER_PAGE = 20;

    private const MAX_REPLIES = 20;

    public function index(Request $request, string $id): JsonResponse
    {
        $note = $this->findNote($id);

        if (! $this->canView($note, $request->user())) {
            abort(404, 'Note not found.');
        }

        $noteId = new ObjectId((string) $note->id);
        $page = max(1, (int) $request->query('page', 1));
        $skip = ($page - 1) * self::PER_PAGE;

        $result = Comment::raw(function ($collection) use ($noteId, $skip) {
            return $collection->aggregate([
                [
                    '$match' => [
                        'note_id' => $noteId,
                        'parent_id' => null,
                        'status' => ['$in' => ['visible', 'deleted']],
                    ],
                ],
                [
                    '$lookup' => [
                        'from' => 'comments',
                        'let' => ['parentId' => '$_id'],
                        'pipeline' => [
                            [
                                '$match' => [
                                    '$expr' => [
                                        '$and' => [
                                            ['$eq' => ['$parent_id', '$$parentId']],
                                            ['$eq' => ['$status', 'visible']],
                                        ],
                                    ],
                                ],
                            ],
                            ['$limit' => 1],
                            ['$project' => ['_id' => 1]],
                        ],
                        'as' => 'visible_reply_sample',
                    ],
                ],
                [
                    '$match' => [
                        '$expr' => [
                            '$or' => [
                                ['$eq' => ['$status', 'visible']],
                                [
                                    '$and' => [
                                        ['$eq' => ['$status', 'deleted']],
                                        ['$gt' => [['$size' => '$visible_reply_sample'], 0]],
                                    ],
                                ],
                            ],
                        ],
                    ],
                ],
                ['$sort' => ['created_at' => -1, '_id' => -1]],
                [
                    '$facet' => [
                        'data' => [
                            ['$skip' => $skip],
                            ['$limit' => self::PER_PAGE],
                        ],
                        'meta' => [
                            ['$count' => 'total'],
                        ],
                    ],
                ],
            ]);
        });

        $resultRow = null;

        foreach ($result as $row) {
            $resultRow = $row;
            break;
        }

        $parents = $this->documents($resultRow['data'] ?? []);
        $meta = $this->documents($resultRow['meta'] ?? []);
        $total = isset($meta[0]['total']) ? (int) $meta[0]['total'] : 0;
        $parentIds = array_values(array_map(fn (array $doc) => $doc['id'] ?? $doc['_id'], $parents));

        $replyGroups = [];

        if ($parentIds !== []) {
            $replyRows = Comment::raw(function ($collection) use ($parentIds) {
                return $collection->aggregate([
                    [
                        '$match' => [
                            'parent_id' => ['$in' => $parentIds],
                            'status' => 'visible',
                        ],
                    ],
                    ['$sort' => ['created_at' => 1, '_id' => 1]],
                    [
                        '$group' => [
                            '_id' => '$parent_id',
                            'count' => ['$sum' => 1],
                            'replies' => ['$push' => '$$ROOT'],
                        ],
                    ],
                    [
                        '$project' => [
                            'count' => 1,
                            'replies' => ['$slice' => ['$replies', self::MAX_REPLIES]],
                        ],
                    ],
                ]);
            });

            foreach ($replyRows as $replyRow) {
                $replyGroups[(string) ($replyRow['id'] ?? $replyRow['_id'])] = [
                    'count' => (int) $replyRow['count'],
                    'replies' => $this->documents($replyRow['replies'] ?? []),
                ];
            }
        }

        $userIds = [];

        foreach ($parents as $parent) {
            if (isset($parent['user_id'])) {
                $userIds[(string) $parent['user_id']] = $parent['user_id'];
            }
        }

        foreach ($replyGroups as $group) {
            foreach ($group['replies'] as $reply) {
                if (isset($reply['user_id'])) {
                    $userIds[(string) $reply['user_id']] = $reply['user_id'];
                }
            }
        }

        $names = [];

        if ($userIds !== []) {
            $users = User::whereIn('_id', array_values($userIds))->get(['_id', 'name']);

            foreach ($users as $user) {
                $names[(string) $user->id] = $user->name;
            }
        }

        $viewer = $request->user();
        $data = [];

        foreach ($parents as $parent) {
            $group = $replyGroups[(string) ($parent['id'] ?? $parent['_id'])] ?? ['count' => 0, 'replies' => []];
            $replies = array_map(
                fn (array $reply): array => $this->rawCommentData($reply, $viewer, $names),
                $group['replies'],
            );

            $data[] = $this->rawCommentData($parent, $viewer, $names, $group['count'], $replies);
        }

        $lastPage = max(1, (int) ceil($total / self::PER_PAGE));

        return response()->json([
            'data' => $data,
            'meta' => [
                'current_page' => $page,
                'per_page' => self::PER_PAGE,
                'total' => $total,
                'last_page' => $lastPage,
            ],
        ]);
    }

    public function store(StoreCommentRequest $request, string $id): JsonResponse
    {
        $note = $this->findNote($id);

        if ($note->status !== 'published') {
            abort(404, 'Note not found.');
        }

        $user = $request->user();
        $validated = $request->validated();
        $parent = null;
        $parentId = null;

        if (isset($validated['parent_id'])) {
            $parent = Comment::whereKey(new ObjectId($validated['parent_id']))->first();

            if (
                $parent === null
                || $parent->status !== 'visible'
                || $parent->parent_id !== null
                || (string) $parent->note_id !== (string) $note->id
            ) {
                throw ValidationException::withMessages([
                    'parent_id' => 'The parent comment is invalid.',
                ]);
            }

            $parentId = new ObjectId((string) $parent->id);
        }

        $comment = new Comment;
        $comment->fill(['body' => $validated['body']]);
        $comment->forceFill([
            'note_id' => new ObjectId((string) $note->id),
            'user_id' => new ObjectId((string) $user->getKey()),
            'parent_id' => $parentId,
            'status' => 'visible',
            'report_count' => 0,
            'edited_at' => null,
        ]);
        $comment->save();

        Note::whereKey($note->getKey())->increment('comment_count');

        if ($parent !== null && (string) $parent->user_id !== (string) $user->getKey()) {
            $this->notifyReply($parent, $comment, $note);
        }

        return response()->json([
            'data' => $this->modelCommentData(
                $comment,
                $user,
                $parentId === null ? 0 : null,
                $parentId === null ? [] : [],
            ),
        ], 201);
    }

    public function update(UpdateCommentRequest $request, string $id): JsonResponse
    {
        $comment = $this->findComment($id);
        $user = $request->user();

        if ((string) $comment->user_id !== (string) $user->getKey()) {
            abort(403, 'Forbidden.');
        }

        if ($comment->status !== 'visible') {
            abort(404, 'Comment not found.');
        }

        $comment->fill(['body' => $request->validated('body')]);
        $comment->forceFill(['edited_at' => now()])->save();

        return response()->json([
            'data' => $this->modelCommentData($comment, $user),
        ]);
    }

    public function destroy(Request $request, string $id, AuditLogger $audit): Response
    {
        $comment = $this->findComment($id);
        $user = $request->user();
        $isAuthor = (string) $comment->user_id === (string) $user->getKey();
        $isAdmin = $user->role === 'super_admin';

        if (! $isAuthor && ! $isAdmin) {
            abort(403, 'Forbidden.');
        }

        if ($comment->status === 'deleted') {
            return response()->noContent();
        }

        $beforeStatus = $comment->status;
        $comment->forceFill(['status' => 'deleted'])->save();

        $this->decrementCommentCount(new ObjectId((string) $comment->note_id));

        if ($isAdmin) {
            $audit->record($user, 'comment_deleted', 'comment', (string) $comment->id, [
                'status' => $beforeStatus,
            ], [
                'status' => 'deleted',
            ]);
        }

        return response()->noContent();
    }

    private function findNote(string $id): Note
    {
        if (! preg_match('/^[a-f0-9]{24}$/i', $id)) {
            abort(404, 'Note not found.');
        }

        $note = Note::whereKey(new ObjectId($id))->first();

        abort_if($note === null, 404, 'Note not found.');

        return $note;
    }

    private function findComment(string $id): Comment
    {
        if (! preg_match('/^[a-f0-9]{24}$/i', $id)) {
            abort(404, 'Comment not found.');
        }

        $comment = Comment::with('user')->whereKey(new ObjectId($id))->first();

        abort_if($comment === null, 404, 'Comment not found.');

        return $comment;
    }

    private function canView(Note $note, User $user): bool
    {
        if ($note->status === 'published') {
            return true;
        }

        if ($note->status === 'hidden') {
            return (string) $note->uploader_id === (string) $user->getKey() || $user->role === 'super_admin';
        }

        return false;
    }

    /**
     * @param  array<string, mixed>  $row
     * @param  array<string, string>  $names
     * @param  array<int, array<string, mixed>>  $replies
     * @return array<string, mixed>
     */
    private function rawCommentData(
        array $row,
        User $viewer,
        array $names,
        ?int $repliesCount = null,
        array $replies = [],
    ): array {
        $status = (string) ($row['status'] ?? 'visible');
        $deleted = $status === 'deleted';
        $userId = (string) $row['user_id'];
        $data = [
            'id' => (string) ($row['id'] ?? $row['_id']),
            'note_id' => (string) $row['note_id'],
            'body' => $deleted ? null : (string) ($row['body'] ?? ''),
            'user' => [
                'id' => $userId,
                'name' => $names[$userId] ?? 'Unknown',
            ],
            'parent_id' => isset($row['parent_id']) ? (string) $row['parent_id'] : null,
            'created_at' => $this->isoDate($row['created_at'] ?? null),
            'edited_at' => $this->isoDate($row['edited_at'] ?? null),
            'deleted' => $deleted,
            'is_mine' => $userId === (string) $viewer->getKey(),
        ];

        if ($repliesCount !== null) {
            $data['replies_count'] = $repliesCount;
            $data['replies'] = $replies;
        }

        return $data;
    }

    /**
     * @param  array<int, array<string, mixed>>  $replies
     * @return array<string, mixed>
     */
    private function modelCommentData(
        Comment $comment,
        User $viewer,
        ?int $repliesCount = null,
        array $replies = [],
    ): array {
        $deleted = $comment->status === 'deleted';
        $userId = (string) $comment->user_id;
        $data = [
            'id' => (string) $comment->id,
            'note_id' => (string) $comment->note_id,
            'body' => $deleted ? null : $comment->body,
            'user' => [
                'id' => $userId,
                'name' => $comment->user?->name ?? 'Unknown',
            ],
            'parent_id' => $comment->parent_id === null ? null : (string) $comment->parent_id,
            'created_at' => $comment->created_at?->toISOString(),
            'edited_at' => $comment->edited_at?->toISOString(),
            'deleted' => $deleted,
            'is_mine' => $userId === (string) $viewer->getKey(),
        ];

        if ($repliesCount !== null) {
            $data['replies_count'] = $repliesCount;
            $data['replies'] = $replies;
        }

        return $data;
    }

    private function notifyReply(Comment $parent, Comment $reply, Note $note): void
    {
        Notification::updateOrCreate(
            ['dedupe_key' => 'comment_reply:'.(string) $reply->id],
            [
                'user_id' => new ObjectId((string) $parent->user_id),
                'type' => 'comment_reply',
                'title' => 'New reply to your comment',
                'body' => 'Someone replied to your comment on "'.mb_substr((string) $note->title, 0, 100).'".',
                'data' => [
                    'note_id' => (string) $note->id,
                    'comment_id' => (string) $reply->id,
                ],
                'read_at' => null,
            ],
        );
    }

    private function decrementCommentCount(ObjectId $noteId): void
    {
        Note::raw(function ($collection) use ($noteId) {
            return $collection->updateOne(
                ['_id' => $noteId],
                [
                    [
                        '$set' => [
                            'comment_count' => [
                                '$max' => [
                                    0,
                                    ['$subtract' => [['$ifNull' => ['$comment_count', 0]], 1]],
                                ],
                            ],
                        ],
                    ],
                ],
            );
        });
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function documents(mixed $value): array
    {
        if ($value instanceof Traversable) {
            return array_values(iterator_to_array($value));
        }

        return is_array($value) ? array_values($value) : [];
    }

    private function isoDate(mixed $value): ?string
    {
        if ($value instanceof UTCDateTime) {
            return $value->toDateTime()->format('Y-m-d\TH:i:s.v\Z');
        }

        if ($value instanceof \DateTimeInterface) {
            return $value->format('Y-m-d\TH:i:s.v\Z');
        }

        return is_string($value) ? $value : null;
    }
}
