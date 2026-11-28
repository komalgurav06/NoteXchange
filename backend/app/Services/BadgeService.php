<?php

namespace App\Services;

use App\Models\Badge;
use App\Models\Note;
use App\Models\NoteRequest;
use App\Models\User;
use App\Models\UserBadge;
use Illuminate\Support\Facades\DB;
use MongoDB\BSON\ObjectId;
use MongoDB\BSON\UTCDateTime;
use MongoDB\Driver\Exception\BulkWriteException;

class BadgeService
{
    public function evaluate(User $user, ?string $sourceType = null, ?string $sourceId = null): void
    {
        $badges = Badge::where('is_active', true)
            ->orderBy('sort_order', 'asc')
            ->get()
            ->keyBy('code');

        if ($badges->isEmpty()) {
            return;
        }

        foreach (config('points.badges') as $code => $definition) {
            $badge = $badges->get($code);

            if ($badge === null) {
                continue;
            }

            $awarded = UserBadge::where('user_id', new ObjectId((string) $user->getKey()))
                ->where('badge_id', new ObjectId((string) $badge->getKey()))
                ->exists();
            $dedupeKey = 'badge:'.(string) $badge->getKey().':user:'.(string) $user->getKey();

            if ($awarded && $this->notificationExists((string) $user->getKey(), $dedupeKey)) {
                continue;
            }

            $qualification = $this->qualification($code, (string) $user->getKey(), $definition);

            if ($qualification === null) {
                continue;
            }

            $context = $this->context($sourceType, $sourceId, $qualification);

            $this->award($user, $badge, $context[0], $context[1], $dedupeKey);
        }
    }

    private function award(User $user, Badge $badge, string $sourceType, ?string $sourceId, string $dedupeKey): void
    {
        $userId = (string) $user->getKey();
        $badgeId = (string) $badge->getKey();
        $now = new UTCDateTime;

        $this->insertIgnoringDuplicate(DB::connection('mongodb')->getCollection('user_badges'), [
            '_id' => new ObjectId,
            'user_id' => new ObjectId($userId),
            'badge_id' => new ObjectId($badgeId),
            'awarded_at' => $now,
            'source_type' => $sourceType,
            'source_id' => $sourceId === null ? null : new ObjectId($sourceId),
        ]);

        if ($this->notificationExists($userId, $dedupeKey)) {
            return;
        }

        $this->insertIgnoringDuplicate(DB::connection('mongodb')->getCollection('notifications'), [
            '_id' => new ObjectId,
            'user_id' => new ObjectId($userId),
            'type' => config('points.badge_notification.type'),
            'title' => config('points.badge_notification.title'),
            'body' => config('points.badge_notification.body'),
            'data' => ['badge_code' => (string) $badge->code],
            'read_at' => null,
            'dedupe_key' => $dedupeKey,
            'created_at' => $now,
            'updated_at' => $now,
        ]);
    }

    private function qualification(string $code, string $userId, array $definition): ?array
    {
        return match ($code) {
            'exam_savior' => $this->qualifyExamSavior($userId, (int) $definition['threshold']),
            'consistent_contributor' => $this->qualifyConsistentContributor($userId, (int) $definition['weeks']),
            'subject_expert' => $this->qualifySubjectExpert(
                $userId,
                (int) $definition['min_notes'],
                (int) $definition['min_ratings'],
                (float) $definition['min_average'],
            ),
            default => null,
        };
    }

    private function qualifyExamSavior(string $userId, int $threshold): ?array
    {
        $rows = NoteRequest::raw(function ($collection) use ($userId) {
            return $collection->aggregate([
                ['$match' => ['fulfilled_by' => new ObjectId($userId)]],
                ['$group' => [
                    '_id' => null,
                    'count' => ['$sum' => 1],
                    'source_id' => ['$min' => '$_id'],
                ]],
            ]);
        });

        foreach ($rows as $row) {
            if ((int) $row['count'] >= $threshold) {
                return ['request', (string) $row['source_id']];
            }
        }

        return null;
    }

    private function qualifyConsistentContributor(string $userId, int $weeks): ?array
    {
        $rows = Note::raw(function ($collection) use ($userId) {
            return $collection->aggregate([
                ['$match' => $this->originalMatch($userId)],
                ['$project' => [
                    'week' => [
                        '$dateToString' => [
                            'format' => '%G-%V',
                            'date' => ['$ifNull' => ['$published_at', '$created_at']],
                            'timezone' => 'UTC',
                        ],
                    ],
                    'source_id' => '$_id',
                ]],
                ['$group' => [
                    '_id' => '$week',
                    'source_id' => ['$first' => '$source_id'],
                ]],
            ]);
        });

        $count = 0;
        $sourceId = null;

        foreach ($rows as $row) {
            $count++;
            $sourceId ??= (string) $row['source_id'];
        }

        return $count >= $weeks ? ['note', $sourceId] : null;
    }

    private function qualifySubjectExpert(string $userId, int $minNotes, int $minRatings, float $minAverage): ?array
    {
        $rows = Note::raw(function ($collection) use ($userId) {
            return $collection->aggregate([
                ['$match' => $this->originalMatch($userId)],
                ['$group' => [
                    '_id' => '$subject_id',
                    'notes' => ['$sum' => 1],
                    'ratings' => ['$sum' => '$rating_count'],
                    'rating_sum' => ['$sum' => '$rating_sum'],
                    'source_id' => ['$first' => '$_id'],
                ]],
            ]);
        });

        foreach ($rows as $row) {
            $ratings = (int) $row['ratings'];

            if ($ratings < $minRatings) {
                continue;
            }

            if ((int) $row['notes'] < $minNotes) {
                continue;
            }

            if ((int) $row['rating_sum'] / max(1, $ratings) < $minAverage) {
                continue;
            }

            return ['note', (string) $row['source_id']];
        }

        return null;
    }

    private function originalMatch(string $userId): array
    {
        return [
            'uploader_id' => new ObjectId($userId),
            'status' => 'published',
            'duplicate_of_id' => null,
            'duplicate_status' => ['$nin' => ['suspected', 'confirmed']],
        ];
    }

    private function context(?string $sourceType, ?string $sourceId, array $qualification): array
    {
        if ($sourceId !== null && in_array($sourceType, ['note', 'rating', 'request'], true)) {
            return [$sourceType === 'rating' ? 'note' : $sourceType, $sourceId];
        }

        return [$qualification[0], $qualification[1]];
    }

    private function notificationExists(string $userId, string $dedupeKey): bool
    {
        return DB::connection('mongodb')->getCollection('notifications')->countDocuments([
            'user_id' => new ObjectId($userId),
            'dedupe_key' => $dedupeKey,
        ]) > 0;
    }

    private function insertIgnoringDuplicate($collection, array $document): void
    {
        try {
            $collection->insertOne($document);
        } catch (BulkWriteException $exception) {
            if ($exception->getCode() !== 11000) {
                throw $exception;
            }
        }
    }
}
