<?php

namespace Tests\Support;

use App\Models\NoteRequest;
use App\Models\PointsHistory;
use App\Models\User;
use Database\Seeders\BadgeSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use MongoDB\BSON\ObjectId;

trait InteractsWithPoints
{
    use InteractsWithNotes;

    protected function setUpPointsEnvironment(): void
    {
        $this->setUpNoteEnvironment();
        $this->clearPointsData();
        (new BadgeSeeder)->run();
    }

    protected function tearDownPointsEnvironment(): void
    {
        $this->clearPointsData();
        $this->tearDownNoteEnvironment();
    }

    protected function clearPointsData(): void
    {
        DB::connection('mongodb')->table('points_history')->delete();
        DB::connection('mongodb')->table('user_badges')->delete();
        DB::connection('mongodb')->table('badges')->delete();
        DB::connection('mongodb')->table('requests')->delete();
        DB::connection('mongodb')->table('request_upvotes')->delete();
    }

    protected function createPointRequest(User $requester, $subject, array $overrides = []): NoteRequest
    {
        $topic = $overrides['topic'] ?? 'NREQ '.Str::upper(Str::random(8));
        $createdAt = $overrides['created_at'] ?? now();
        $request = new NoteRequest;
        $request->fill([
            'topic' => $topic,
            'description' => 'Test request used by points tests.',
        ]);
        $request->forceFill(array_merge([
            'topic_normalized' => mb_strtolower(preg_replace('/\s+/u', ' ', trim($topic)) ?? ''),
            'requester_id' => new ObjectId((string) $requester->id),
            'department_id' => new ObjectId((string) $subject->department_id),
            'semester_id' => new ObjectId((string) $subject->semester_id),
            'subject_id' => new ObjectId((string) $subject->id),
            'status' => 'open',
            'upvote_count' => 0,
            'created_at' => $createdAt,
            'updated_at' => $createdAt,
        ], $overrides));
        $request->save();

        return $request;
    }

    protected function pointsOf(User $user): int
    {
        return (int) User::whereKey(new ObjectId((string) $user->getKey()))->first()?->points_total;
    }

    protected function historySumFor(User $user): int
    {
        return (int) PointsHistory::where('user_id', new ObjectId((string) $user->getKey()))
            ->get()
            ->sum(fn (PointsHistory $entry): int => (int) $entry->points);
    }

    protected function addHistory(User $user, int $points, string $reason, string $key, ?ObjectId $departmentId = null, ?ObjectId $subjectId = null, ?ObjectId $noteId = null, ?ObjectId $requestId = null, $createdAt = null): PointsHistory
    {
        $entry = new PointsHistory;
        $entry->forceFill([
            'user_id' => new ObjectId((string) $user->getKey()),
            'points' => $points,
            'reason' => $reason,
            'source_type' => $noteId !== null ? 'note' : 'request',
            'source_id' => $noteId ?? $requestId ?? new ObjectId,
            'note_id' => $noteId,
            'request_id' => $requestId,
            'subject_id' => $subjectId,
            'department_id' => $departmentId,
            'idempotency_key' => $key,
        ]);

        if ($createdAt !== null) {
            $entry->created_at = $createdAt;
        }

        $entry->save();
        DB::connection('mongodb')->getCollection('users')->updateOne(
            ['_id' => new ObjectId((string) $user->getKey())],
            ['$inc' => ['points_total' => $points]],
        );

        return $entry;
    }
}
