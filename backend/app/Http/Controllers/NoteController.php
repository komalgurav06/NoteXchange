<?php

namespace App\Http\Controllers;

use App\Http\Requests\Note\IndexNotesRequest;
use App\Http\Requests\Note\StoreNoteRequest;
use App\Http\Requests\Note\UpdateNoteRequest;
use App\Http\Resources\NoteResource;
use App\Models\Note;
use App\Models\Rating;
use App\Models\Subject;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\NoteStorage;
use App\Services\PointsHook;
use App\Services\PointsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Str;
use MongoDB\BSON\ObjectId;
use Throwable;

class NoteController extends Controller
{
    private const INDEX_RELATIONS = ['department', 'semester', 'subject', 'uploader', 'duplicateOf'];

    public function __construct(private readonly PointsService $points) {}

    public function index(IndexNotesRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $query = Note::query()->where('status', 'published');

        if (($validated['include_copies'] ?? '0') !== '1') {
            $query->whereNull('duplicate_of_id');
        }

        $this->applyFilters($query, $validated);

        match ($validated['sort'] ?? 'newest') {
            'downloads' => $query->orderBy('download_count', 'desc')->orderBy('_id', 'desc'),
            'rating' => $query->orderBy('rating_average', 'desc')->orderBy('_id', 'desc'),
            default => $query->orderBy('created_at', 'desc')->orderBy('_id', 'desc'),
        };

        $notes = $query->with(self::INDEX_RELATIONS)->paginate(20);

        $counts = $this->copiesCountFor(
            collect($notes->items())
                ->filter(fn (Note $note): bool => $note->duplicate_of_id === null)
                ->map(fn (Note $note): string => (string) $note->id)
                ->all(),
        );

        foreach ($notes->items() as $note) {
            if ($note->duplicate_of_id === null) {
                $note->setAttribute('copies_count', $counts[(string) $note->id] ?? 0);
            }
        }

        return $this->paginatedResponse($notes, $request);
    }

    public function store(StoreNoteRequest $request, NoteStorage $storage): JsonResponse
    {
        $validated = $request->validated();
        $file = $request->file('file');
        $user = $request->user();

        $subject = Subject::whereKey(new ObjectId($validated['subject_id']))
            ->where('is_active', true)
            ->first();

        abort_if($subject === null, 422, 'The selected subject is invalid or inactive.');

        $path = $file->getRealPath();
        $hash = $path === false ? false : hash_file('sha256', $path);

        if ($hash === false) {
            return response()->json(['message' => 'The file could not be processed.'], 422);
        }

        $blocked = Note::where('file_hash', $hash)
            ->whereIn('status', ['hidden', 'removed'])
            ->exists();

        if ($blocked) {
            return response()->json(['message' => 'This file cannot be uploaded.'], 409);
        }

        $uploaderId = new ObjectId((string) $user->getKey());

        $ownPublished = Note::where('file_hash', $hash)
            ->where('uploader_id', $uploaderId)
            ->where('status', 'published')
            ->orderBy('created_at', 'asc')
            ->first();

        if ($ownPublished !== null) {
            return response()->json([
                'message' => 'You have already uploaded this file.',
                'note' => [
                    'id' => (string) $ownPublished->id,
                    'title' => $ownPublished->title,
                ],
            ], 409);
        }

        $original = Note::where('file_hash', $hash)
            ->where('status', 'published')
            ->whereNull('duplicate_of_id')
            ->where('uploader_id', '!=', $uploaderId)
            ->orderBy('created_at', 'asc')
            ->orderBy('_id', 'asc')
            ->first();

        $isCopy = $original !== null;

        $stored = $storage->store($file);

        try {
            $note = new Note;
            $note->fill([
                'title' => $validated['title'],
                'description' => $validated['description'] ?? null,
                'subject_id' => new ObjectId($validated['subject_id']),
                'material_type' => $validated['material_type'],
                'tags' => $validated['tags'] ?? [],
                'professor_name' => $validated['professor_name'] ?? null,
                'academic_year' => $validated['academic_year'],
            ]);
            $note->forceFill([
                'department_id' => new ObjectId((string) $subject->department_id),
                'semester_id' => new ObjectId((string) $subject->semester_id),
                'uploader_id' => $uploaderId,
                'file_disk' => 'local',
                'file_path' => $stored['path'],
                'file_hash' => $stored['sha256'],
                'file_size' => $stored['size'],
                'page_count' => null,
                'mime_type' => 'application/pdf',
                'original_filename' => mb_substr($file->getClientOriginalName(), 0, 255),
                'status' => 'published',
                'duplicate_status' => $isCopy ? 'suspected' : 'none',
                'duplicate_of_id' => $isCopy ? new ObjectId((string) $original->id) : null,
                'version_of_id' => null,
                'version_number' => null,
                'download_count' => 0,
                'view_count' => 0,
                'comment_count' => 0,
                'rating_count' => 0,
                'rating_sum' => 0,
                'report_count' => 0,
                'rating_average' => 0.0,
                'subject_name' => $subject->name,
                'uploader_name' => $user->name,
                'published_at' => now(),
            ]);
            $note->save();
        } catch (Throwable $exception) {
            try {
                $storage->delete($stored['path']);
            } catch (Throwable) {
            }

            throw $exception;
        }

        if (! $isCopy) {
            PointsHook::run(fn () => $this->points->awardNoteUpload($note));
        }

        $note->load(self::INDEX_RELATIONS);

        return response()->json([
            'data' => (new NoteResource($note))->resolve($request),
        ], 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $note = $this->findNote($id);

        if (! $this->canView($note, $request->user())) {
            abort(404, 'Note not found.');
        }

        if ($note->duplicate_of_id === null) {
            $counts = $this->copiesCountFor([(string) $note->id]);
            $note->setAttribute('copies_count', $counts[(string) $note->id] ?? 0);
        }

        $rating = Rating::where('note_id', new ObjectId((string) $note->id))
            ->where('user_id', new ObjectId((string) $request->user()->getKey()))
            ->where('status', 'active')
            ->first();

        $note->setAttribute('my_rating', $rating === null ? null : (int) $rating->value);

        return response()->json([
            'data' => (new NoteResource($note))->resolve($request),
        ]);
    }

    public function copies(Request $request, string $id): JsonResponse
    {
        $original = $this->findNote($id);

        if ($original->duplicate_of_id !== null || ! $this->canView($original, $request->user())) {
            abort(404, 'Note not found.');
        }

        $copies = Note::where('duplicate_of_id', new ObjectId($id))
            ->where('status', 'published')
            ->with(self::INDEX_RELATIONS)
            ->orderBy('created_at', 'desc')
            ->orderBy('_id', 'desc')
            ->paginate(20);

        return $this->paginatedResponse($copies, $request);
    }

    public function file(Request $request, string $id, NoteStorage $storage): Response
    {
        return $this->serveFile($request, $id, $storage, false);
    }

    public function download(Request $request, string $id, NoteStorage $storage): Response
    {
        return $this->serveFile($request, $id, $storage, true);
    }

    public function update(UpdateNoteRequest $request, string $id): JsonResponse
    {
        $note = $this->findNote($id);
        $user = $request->user();

        if ((string) $note->uploader_id !== (string) $user->getKey()) {
            abort(403, 'Forbidden.');
        }

        $note->fill($request->safe()->only([
            'title',
            'description',
            'tags',
            'professor_name',
            'academic_year',
            'material_type',
        ]));
        $note->save();
        $note->load(self::INDEX_RELATIONS);

        return response()->json([
            'data' => (new NoteResource($note))->resolve($request),
        ]);
    }

    public function destroy(Request $request, string $id, NoteStorage $storage, AuditLogger $audit): Response
    {
        $note = $this->findNote($id);
        $user = $request->user();

        $isOwner = (string) $note->uploader_id === (string) $user->getKey();
        $isAdmin = $user->role === 'super_admin';

        if (! $isOwner && ! $isAdmin) {
            abort(403, 'Forbidden.');
        }

        if ($note->status === 'deleted') {
            return response()->noContent();
        }

        if ($isAdmin && $note->duplicate_of_id === null) {
            return $this->adminDeleteOriginal($note, $user, $storage, $audit);
        }

        $beforeStatus = $note->status;
        $note->forceFill(['status' => 'deleted'])->save();
        $this->deleteStoredFile($storage, $note->file_path);

        if ($isAdmin) {
            $audit->record($user, 'note_deleted', 'note', (string) $note->id, [
                'status' => $beforeStatus,
            ], [
                'status' => 'deleted',
            ]);
        }

        if (! $isAdmin && $isOwner && $note->duplicate_of_id === null) {
            $this->promoteOldestCopy($note);
        }

        PointsHook::run(fn () => $this->points->reverseForNote($note));

        return response()->noContent();
    }

    public function myNotes(Request $request): JsonResponse
    {
        $notes = Note::where('uploader_id', new ObjectId((string) $request->user()->getKey()))
            ->where('status', '!=', 'deleted')
            ->with(self::INDEX_RELATIONS)
            ->orderBy('created_at', 'desc')
            ->orderBy('_id', 'desc')
            ->paginate(20);

        return $this->paginatedResponse($notes, $request);
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    private function applyFilters($query, array $validated): void
    {
        foreach (['department_id', 'semester_id', 'subject_id', 'uploader_id'] as $field) {
            if (isset($validated[$field])) {
                $query->where($field, new ObjectId($validated[$field]));
            }
        }

        if (isset($validated['material_type'])) {
            $query->where('material_type', $validated['material_type']);
        }

        if (isset($validated['tag']) && $validated['tag'] !== '') {
            $query->where('tags', $validated['tag']);
        }

        if (isset($validated['q']) && $validated['q'] !== '') {
            $term = '%'.$validated['q'].'%';

            $query->where(function ($query) use ($term): void {
                $query->where('title', 'like', $term)
                    ->orWhere('subject_name', 'like', $term)
                    ->orWhere('tags', 'like', $term);
            });
        }
    }

    private function findNote(string $id): Note
    {
        if (! preg_match('/^[a-f0-9]{24}$/i', $id)) {
            abort(404, 'Note not found.');
        }

        $note = Note::whereKey(new ObjectId($id))
            ->with(self::INDEX_RELATIONS)
            ->first();

        abort_if($note === null, 404, 'Note not found.');

        return $note;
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

    private function serveFile(Request $request, string $id, NoteStorage $storage, bool $attachment): Response
    {
        $note = $this->findNote($id);
        $user = $request->user();

        if ($note->status !== 'published' && (string) $note->uploader_id !== (string) $user->getKey() && $user->role !== 'super_admin') {
            abort(404, 'Note not found.');
        }

        try {
            $bytes = $storage->read($note->file_path);
        } catch (Throwable) {
            abort(404, 'The note file is not available.');
        }

        if ($attachment) {
            Note::whereKey(new ObjectId($id))->increment('download_count');
        }

        $filename = Str::slug($note->title);
        $filename = $filename === '' ? 'note' : $filename;

        return response($bytes, 200, [
            'Content-Type' => 'application/pdf',
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
            'Content-Disposition' => ($attachment ? 'attachment' : 'inline').'; filename="'.$filename.'.pdf"',
        ]);
    }

    private function adminDeleteOriginal(Note $note, User $user, NoteStorage $storage, AuditLogger $audit): Response
    {
        $beforeStatus = $note->status;
        $note->forceFill(['status' => 'deleted'])->save();
        $this->deleteStoredFile($storage, $note->file_path);

        $audit->record($user, 'note_deleted', 'note', (string) $note->id, [
            'status' => $beforeStatus,
        ], [
            'status' => 'deleted',
        ]);

        $copies = Note::where('duplicate_of_id', new ObjectId((string) $note->id))
            ->where('file_hash', $note->file_hash)
            ->where('status', '!=', 'deleted')
            ->get();

        foreach ($copies as $copy) {
            $copyBeforeStatus = $copy->status;

            $copy->forceFill([
                'status' => 'removed',
                'removed_at' => now(),
                'removed_by' => new ObjectId((string) $user->getKey()),
                'moderation_reason' => 'Original note deleted by an administrator.',
            ])->save();

            $this->deleteStoredFile($storage, $copy->file_path);

            $audit->record($user, 'note_deleted', 'note', (string) $copy->id, [
                'status' => $copyBeforeStatus,
            ], [
                'status' => 'removed',
            ]);
        }

        PointsHook::run(fn () => $this->points->reverseForNote($note));

        foreach ($copies as $copy) {
            PointsHook::run(fn () => $this->points->reverseForNote($copy));
        }

        return response()->noContent();
    }

    private function promoteOldestCopy(Note $original): void
    {
        $copy = Note::where('duplicate_of_id', new ObjectId((string) $original->id))
            ->where('file_hash', $original->file_hash)
            ->where('status', 'published')
            ->orderBy('created_at', 'asc')
            ->orderBy('_id', 'asc')
            ->first();

        if ($copy === null) {
            return;
        }

        $copy->forceFill([
            'duplicate_of_id' => null,
            'duplicate_status' => 'none',
        ])->save();

        Note::where('duplicate_of_id', new ObjectId((string) $original->id))
            ->whereKeyNot(new ObjectId((string) $copy->id))
            ->where('status', '!=', 'deleted')
            ->update([
                'duplicate_of_id' => new ObjectId((string) $copy->id),
            ]);
    }

    private function deleteStoredFile(NoteStorage $storage, string $path): void
    {
        try {
            $storage->delete($path);
        } catch (Throwable) {
        }
    }

    /**
     * @param  array<int, string>  $ids
     * @return array<string, int>
     */
    private function copiesCountFor(array $ids): array
    {
        if ($ids === []) {
            return [];
        }

        $objectIds = array_map(fn (string $id): ObjectId => new ObjectId($id), $ids);

        $rows = Note::raw(function ($collection) use ($objectIds) {
            return $collection->aggregate([
                [
                    '$match' => [
                        'duplicate_of_id' => ['$in' => $objectIds],
                        'status' => 'published',
                    ],
                ],
                [
                    '$group' => [
                        '_id' => '$duplicate_of_id',
                        'count' => ['$sum' => 1],
                    ],
                ],
            ]);
        });

        $counts = [];

        foreach ($rows as $row) {
            $counts[(string) $row['_id']] = (int) $row['count'];
        }

        return $counts;
    }

    private function paginatedResponse($notes, Request $request): JsonResponse
    {
        return response()->json([
            'data' => NoteResource::collection($notes->getCollection())->resolve($request),
            'meta' => [
                'current_page' => $notes->currentPage(),
                'per_page' => $notes->perPage(),
                'total' => $notes->total(),
                'last_page' => $notes->lastPage(),
            ],
        ]);
    }
}
