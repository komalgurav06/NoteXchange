<?php

namespace App\Services;

use App\Models\Note;
use App\Models\NoteRequest;
use App\Models\PointsHistory;
use App\Models\Rating;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use MongoDB\BSON\ObjectId;
use MongoDB\BSON\UTCDateTime;
use MongoDB\Driver\Exception\BulkWriteException;

class PointsService
{
    private bool $dryRun = false;

    private int $dryRunWrites = 0;

    public function __construct(private readonly BadgeService $badges) {}

    public function setDryRun(bool $dryRun): void
    {
        $this->dryRun = $dryRun;
        $this->dryRunWrites = 0;
    }

    public function dryRunWrites(): int
    {
        return $this->dryRunWrites;
    }

    public function awardNoteUpload(Note $note): void
    {
        if (! $this->isEligibleOriginal($note)) {
            return;
        }

        $user = $this->findUser((string) $note->uploader_id);

        if ($user === null) {
            return;
        }

        $noteId = (string) $note->id;

        $this->record([
            'user_id' => (string) $user->getKey(),
            'points' => (int) config('points.note_upload.points'),
            'reason' => config('points.reasons.note_upload'),
            'source_type' => 'note',
            'source_id' => $noteId,
            'note_id' => $noteId,
            'subject_id' => $this->nullableString($note->subject_id),
            'department_id' => $this->nullableString($user->department_id),
            'idempotency_key' => 'note:'.$noteId.':upload',
        ], $user);
    }

    public function awardRequestFulfilled(NoteRequest $request, Note $note, ?User $fulfiller = null): void
    {
        if ($note->status !== 'published') {
            return;
        }

        $userId = $fulfiller === null ? $this->nullableString($request->fulfilled_by) : (string) $fulfiller->getKey();

        if ($userId === null) {
            return;
        }

        $user = $this->findUser($userId);

        if ($user === null) {
            return;
        }

        $requestId = (string) $request->getKey();

        $this->record([
            'user_id' => $userId,
            'points' => (int) config('points.request_fulfilled.points'),
            'reason' => config('points.reasons.request_fulfilled'),
            'source_type' => 'request',
            'source_id' => $requestId,
            'note_id' => (string) $note->id,
            'request_id' => $requestId,
            'subject_id' => $this->nullableString($note->subject_id),
            'department_id' => $this->nullableString($user->department_id),
            'idempotency_key' => 'request:'.$requestId.':fulfilled',
        ], $user);
    }

    public function syncRating(Rating $rating, Note $note, ?int $value = null): void
    {
        $ratingId = (string) $rating->getKey();
        $ratingValue = $value ?? (int) $rating->value;
        $highMin = (int) config('points.rating.high_value_min');
        $midValue = (int) config('points.rating.mid_value');

        $base = match (true) {
            $ratingValue >= $highMin => (int) config('points.rating.high_points'),
            $ratingValue === $midValue => (int) config('points.rating.mid_points'),
            default => (int) config('points.rating.low_points'),
        };

        $desired = $this->isEligibleOriginal($note) ? $base : 0;
        $otherPoints = $this->sumRatingPointsForNote((string) $note->id, $ratingId);
        $cap = (int) config('points.rating.cap_per_note');
        $desired = min($desired, max(0, $cap - $otherPoints));
        $current = $this->sum([
            'reason' => config('points.reasons.rating'),
            'rating_id' => new ObjectId($ratingId),
        ]);
        $delta = $desired - $current;

        if ($delta === 0) {
            return;
        }

        $user = $this->findUser((string) $note->uploader_id);

        if ($user === null) {
            return;
        }

        $this->record([
            'user_id' => (string) $user->getKey(),
            'points' => $delta,
            'reason' => config('points.reasons.rating'),
            'source_type' => 'rating',
            'source_id' => $ratingId,
            'note_id' => (string) $note->id,
            'rating_id' => $ratingId,
            'subject_id' => $this->nullableString($note->subject_id),
            'department_id' => $this->nullableString($user->department_id),
            'idempotency_key' => 'rating:'.$ratingId.':from:'.$current.':to:'.$desired,
        ], $user);
    }

    public function reverseForNote(Note $note): void
    {
        $noteId = (string) $note->id;
        $rows = $this->sumPerUser(['note_id' => new ObjectId($noteId)]);

        foreach ($rows as $userId => $total) {
            $total = (int) $total;

            if ($total === 0) {
                continue;
            }

            $user = $this->findUser((string) $userId);

            $this->record([
                'user_id' => (string) $userId,
                'points' => -$total,
                'reason' => config('points.reasons.reversal'),
                'source_type' => 'note',
                'source_id' => $noteId,
                'note_id' => $noteId,
                'subject_id' => $this->nullableString($note->subject_id),
                'department_id' => $user === null ? null : $this->nullableString($user->department_id),
                'idempotency_key' => 'reversal:note:'.$noteId.':user:'.$userId.':'.$total,
            ], $user);
        }
    }

    public function reverseForRequest(NoteRequest $request): void
    {
        $requestId = (string) $request->getKey();
        $rows = $this->sumPerUser(['request_id' => new ObjectId($requestId)]);
        $note = $request->fulfilled_note_id === null ? null : Note::whereKey(new ObjectId((string) $request->fulfilled_note_id))->first();

        foreach ($rows as $userId => $total) {
            $total = (int) $total;

            if ($total === 0) {
                continue;
            }

            $user = $this->findUser((string) $userId);
            $subjectId = $note === null
                ? $this->nullableString($request->subject_id)
                : $this->nullableString($note->subject_id);

            $this->record([
                'user_id' => (string) $userId,
                'points' => -$total,
                'reason' => config('points.reasons.reversal'),
                'source_type' => 'request',
                'source_id' => $requestId,
                'request_id' => $requestId,
                'note_id' => $note === null ? null : (string) $note->id,
                'subject_id' => $subjectId,
                'department_id' => $user === null ? null : $this->nullableString($user->department_id),
                'idempotency_key' => 'reversal:request:'.$requestId.':user:'.$userId.':'.$total,
            ], $user);
        }
    }

    public function sumHistoryForUser(string $userId): int
    {
        return $this->sum(['user_id' => new ObjectId($userId)]);
    }

    public function recalculateTotal(User $user, ?int $total = null): bool
    {
        $total ??= $this->sumHistoryForUser((string) $user->getKey());

        if ($this->dryRun) {
            return (int) $user->points_total !== $total;
        }

        if ((int) $user->points_total === $total) {
            return false;
        }

        DB::connection('mongodb')->getCollection('users')->updateOne(
            ['_id' => new ObjectId((string) $user->getKey())],
            ['$set' => ['points_total' => $total]],
        );

        return true;
    }

    private function record(array $entry, ?User $user): bool
    {
        $collection = DB::connection('mongodb')->getCollection('points_history');

        if ($this->dryRun) {
            if ($collection->findOne(['idempotency_key' => (string) $entry['idempotency_key']]) !== null) {
                return false;
            }

            $this->dryRunWrites++;

            return false;
        }

        $now = new UTCDateTime;
        $document = [
            '_id' => new ObjectId,
            'user_id' => new ObjectId($entry['user_id']),
            'points' => (int) $entry['points'],
            'reason' => (string) $entry['reason'],
            'source_type' => (string) $entry['source_type'],
            'source_id' => new ObjectId($entry['source_id']),
            'note_id' => $this->objectIdOrNull($entry['note_id'] ?? null),
            'request_id' => $this->objectIdOrNull($entry['request_id'] ?? null),
            'rating_id' => $this->objectIdOrNull($entry['rating_id'] ?? null),
            'subject_id' => $this->objectIdOrNull($entry['subject_id'] ?? null),
            'department_id' => $this->objectIdOrNull($entry['department_id'] ?? null),
            'idempotency_key' => (string) $entry['idempotency_key'],
            'created_at' => $now,
        ];

        try {
            $collection->insertOne($document);
        } catch (BulkWriteException $exception) {
            if ($exception->getCode() === 11000) {
                return false;
            }

            throw $exception;
        }

        if ($entry['points'] !== 0) {
            DB::connection('mongodb')->getCollection('users')->updateOne(
                ['_id' => $document['user_id']],
                ['$inc' => ['points_total' => (int) $entry['points']]],
            );
        }

        if ($user === null) {
            $user = $this->findUser($entry['user_id']);
        }

        if ($user !== null) {
            $this->badges->evaluate($user, (string) $entry['source_type'], (string) $entry['source_id']);
        }

        return true;
    }

    private function sum(array $match): int
    {
        $rows = PointsHistory::raw(function ($collection) use ($match) {
            return $collection->aggregate([
                ['$match' => $match],
                ['$group' => ['_id' => null, 'total' => ['$sum' => '$points']]],
            ]);
        });

        foreach ($rows as $row) {
            return (int) $row['total'];
        }

        return 0;
    }

    private function sumPerUser(array $match): array
    {
        $rows = PointsHistory::raw(function ($collection) use ($match) {
            return $collection->aggregate([
                ['$match' => $match],
                ['$group' => ['_id' => '$user_id', 'total' => ['$sum' => '$points']]],
            ]);
        });

        $result = [];

        foreach ($rows as $row) {
            $result[(string) $row['_id']] = (int) $row['total'];
        }

        return $result;
    }

    private function sumRatingPointsForNote(string $noteId, string $ratingId): int
    {
        return $this->sum([
            'note_id' => new ObjectId($noteId),
            'reason' => config('points.reasons.rating'),
            'rating_id' => ['$ne' => new ObjectId($ratingId)],
        ]);
    }

    private function isEligibleOriginal(Note $note): bool
    {
        return $note->status === 'published'
            && $note->duplicate_of_id === null
            && ! in_array($note->duplicate_status, ['suspected', 'confirmed'], true);
    }

    private function findUser(string $id): ?User
    {
        return User::whereKey(new ObjectId($id))->first();
    }

    private function objectIdOrNull(mixed $value): ?ObjectId
    {
        if ($value === null || $value === '') {
            return null;
        }

        if ($value instanceof ObjectId) {
            return $value;
        }

        return new ObjectId((string) $value);
    }

    private function nullableString(mixed $value): ?string
    {
        return $value === null || $value === '' ? null : (string) $value;
    }
}
