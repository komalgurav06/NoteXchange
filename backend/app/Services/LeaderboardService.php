<?php

namespace App\Services;

use App\Models\Badge;
use App\Models\Department;
use App\Models\Note;
use App\Models\NoteRequest;
use App\Models\PointsHistory;
use App\Models\User;
use App\Models\UserBadge;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use MongoDB\BSON\ObjectId;
use MongoDB\BSON\UTCDateTime;

class LeaderboardService
{
    public function board(User $viewer, string $scope, ?string $departmentId, ?string $subjectId, string $period, int $page): array
    {
        $ranked = $this->rankedRows($scope, $departmentId, $subjectId, $period);
        $perPage = (int) config('points.leaderboard.per_page');
        $pageRows = array_slice($ranked, ($page - 1) * $perPage, $perPage);
        $userIds = array_map(static fn (array $row): string => (string) $row['_id'], $pageRows);
        $users = $this->usersFor($userIds);
        $departments = $this->departmentsFor($pageRows, $users);
        $notesCount = $this->notesCountFor($userIds);
        $badges = $this->badgesFor($userIds);
        $viewerId = (string) $viewer->getKey();
        $entries = [];

        foreach ($pageRows as $row) {
            $userId = (string) $row['_id'];
            $user = $users->get($userId);
            $department = $user?->department_id === null ? null : ($departments[(string) $user->department_id] ?? null);

            $entries[] = [
                'rank' => (int) $row['rank'],
                'user_id' => $userId,
                'user_name' => $user?->name ?? '',
                'department_code' => $department['code'] ?? null,
                'department_name' => $department['name'] ?? null,
                'points' => (int) $row['points'],
                'notes_count' => $notesCount[$userId] ?? 0,
                'badges' => $badges[$userId] ?? [],
                'is_me' => $userId === $viewerId,
            ];
        }

        $myRank = null;
        $myPoints = null;

        foreach ($ranked as $row) {
            if ((string) $row['_id'] === $viewerId) {
                $myRank = (int) $row['rank'];
                $myPoints = (int) $row['points'];
                break;
            }
        }

        return [
            'entries' => $entries,
            'meta' => [
                'scope' => $scope,
                'period' => $period,
                'current_page' => $page,
                'per_page' => $perPage,
                'total' => count($ranked),
                'last_page' => max(1, (int) ceil(count($ranked) / $perPage)),
                'my_rank' => $myRank,
                'my_points' => $myPoints,
            ],
        ];
    }

    public function me(User $viewer): array
    {
        $viewerId = (string) $viewer->getKey();
        $collegeRank = $this->rankFor($this->rankedRows('college', null, null, 'all'), $viewerId);
        $departmentRank = null;

        if ($viewer->department_id !== null) {
            $departmentRank = $this->rankFor(
                $this->rankedRows('department', (string) $viewer->department_id, null, 'all'),
                $viewerId,
            );
        }

        $breakdownRows = DB::connection('mongodb')
            ->getCollection((new PointsHistory)->getTable())
            ->aggregate([
                ['$match' => ['user_id' => new ObjectId($viewerId)]],
                ['$group' => ['_id' => '$reason', 'points' => ['$sum' => '$points']]],
                ['$sort' => ['_id' => 1]],
            ]);
        $breakdown = [];

        foreach ($breakdownRows as $row) {
            $breakdown[(string) $row['_id']] = (int) $row['points'];
        }

        $history = PointsHistory::where('user_id', new ObjectId($viewerId))
            ->orderBy('created_at', 'desc')
            ->orderBy('_id', 'desc')
            ->limit((int) config('points.me.history_limit'))
            ->get();

        $noteIds = [];
        $requestIds = [];

        foreach ($history as $entry) {
            $noteId = $entry->note_id ?? ($entry->source_type === 'note' ? $entry->source_id : null);
            $requestId = $entry->request_id ?? ($entry->source_type === 'request' ? $entry->source_id : null);

            if ($noteId !== null) {
                $noteIds[(string) $noteId] = new ObjectId((string) $noteId);
            }

            if ($requestId !== null) {
                $requestIds[(string) $requestId] = new ObjectId((string) $requestId);
            }
        }

        $notes = $noteIds === [] ? collect() : Note::whereIn('_id', array_values($noteIds))->get()->keyBy(fn (Note $note): string => (string) $note->id);
        $requests = $requestIds === [] ? collect() : NoteRequest::whereIn('_id', array_values($requestIds))->get()->keyBy(fn (NoteRequest $request): string => (string) $request->id);
        $historyItems = [];

        foreach ($history as $entry) {
            $noteId = $entry->note_id ?? ($entry->source_type === 'note' ? $entry->source_id : null);
            $requestId = $entry->request_id ?? ($entry->source_type === 'request' ? $entry->source_id : null);
            $note = $noteId === null ? null : $notes->get((string) $noteId);
            $request = $requestId === null ? null : $requests->get((string) $requestId);

            $historyItems[] = [
                'reason' => (string) $entry->reason,
                'points' => (int) $entry->points,
                'created_at' => $entry->created_at?->toISOString(),
                'note' => $note !== null && $this->noteVisible($note, $viewer)
                    ? ['id' => (string) $note->id, 'title' => (string) $note->title]
                    : null,
                'request' => $request !== null && $this->requestVisible($request, $viewer)
                    ? ['id' => (string) $request->id, 'topic' => (string) $request->topic]
                    : null,
            ];
        }

        $badges = UserBadge::where('user_id', new ObjectId($viewerId))
            ->with('badge')
            ->orderBy('awarded_at', 'desc')
            ->get()
            ->filter(fn (UserBadge $userBadge): bool => $userBadge->badge !== null && $userBadge->badge->is_active)
            ->map(fn (UserBadge $userBadge): array => [
                'code' => (string) $userBadge->badge->code,
                'name' => (string) $userBadge->badge->name,
                'awarded_at' => $userBadge->awarded_at?->toISOString(),
            ])
            ->values()
            ->all();

        return [
            'points_total' => (int) $viewer->points_total,
            'college_rank' => $collegeRank,
            'department_rank' => $departmentRank,
            'badges' => $badges,
            'points_by_reason' => $breakdown,
            'history' => $historyItems,
        ];
    }

    public function badges(): array
    {
        return Badge::where('is_active', true)
            ->orderBy('sort_order', 'asc')
            ->get()
            ->map(function (Badge $badge): array {
                $definition = config('points.badges.'.$badge->code, []);

                return [
                    'code' => (string) $badge->code,
                    'name' => (string) $badge->name,
                    'description' => (string) $badge->description,
                    'how_to_earn' => (string) ($definition['how_to_earn'] ?? $badge->description),
                ];
            })
            ->all();
    }

    private function rankedRows(string $scope, ?string $departmentId, ?string $subjectId, string $period): array
    {
        $match = [];

        if ($scope === 'department' && $departmentId !== null) {
            $match['department_id'] = new ObjectId($departmentId);
        }

        if ($scope === 'subject' && $subjectId !== null) {
            $match['subject_id'] = new ObjectId($subjectId);
        }

        if ($period === '30d') {
            $since = now()->subDays((int) config('points.leaderboard.period_days'))->getTimestamp() * 1000;
            $match['created_at'] = ['$gte' => new UTCDateTime($since)];
        }

        $rows = DB::connection('mongodb')
            ->getCollection((new PointsHistory)->getTable())
            ->aggregate([
                ['$match' => (object) $match],
                ['$group' => ['_id' => '$user_id', 'points' => ['$sum' => '$points']]],
                ['$match' => ['points' => ['$gt' => 0]]],
                ['$sort' => ['points' => -1, '_id' => 1]],
            ]);
        $rows = $this->rows($rows);
        $objectIds = array_map(static fn (array $row): ObjectId => new ObjectId((string) $row['_id']), $rows);
        $users = $this->usersFor(array_map(static fn (ObjectId $id): string => (string) $id, $objectIds));
        $eligible = [];

        foreach ($rows as $row) {
            if ($users->has((string) $row['_id'])) {
                $eligible[] = $row;
            }
        }

        $ranked = [];
        $rank = 0;
        $previous = null;

        foreach ($eligible as $index => $row) {
            $points = (int) $row['points'];

            if ($points !== $previous) {
                $rank = $index + 1;
                $previous = $points;
            }

            $ranked[] = [
                '_id' => (string) $row['_id'],
                'points' => $points,
                'rank' => $rank,
            ];
        }

        return $ranked;
    }

    private function rankFor(array $rows, string $userId): ?int
    {
        foreach ($rows as $row) {
            if ((string) $row['_id'] === $userId) {
                return (int) $row['rank'];
            }
        }

        return null;
    }

    private function usersFor(array $ids): Collection
    {
        if ($ids === []) {
            return collect();
        }

        $objectIds = array_map(static fn (string $id): ObjectId => new ObjectId($id), $ids);

        return User::whereIn('_id', $objectIds)
            ->where('role', 'student')
            ->where('status', 'approved')
            ->get()
            ->keyBy(fn (User $user): string => (string) $user->id);
    }

    private function departmentsFor(array $rows, Collection $users): array
    {
        $ids = [];

        foreach ($rows as $row) {
            $user = $users->get((string) $row['_id']);

            if ($user?->department_id !== null) {
                $ids[(string) $user->department_id] = new ObjectId((string) $user->department_id);
            }
        }

        if ($ids === []) {
            return [];
        }

        return Department::whereIn('_id', array_values($ids))
            ->get()
            ->keyBy(fn ($department): string => (string) $department->id)
            ->map(fn ($department): array => [
                'code' => (string) $department->code,
                'name' => (string) $department->name,
            ])
            ->all();
    }

    private function notesCountFor(array $userIds): array
    {
        if ($userIds === []) {
            return [];
        }

        $objectIds = array_map(static fn (string $id): ObjectId => new ObjectId($id), $userIds);
        $rows = DB::connection('mongodb')
            ->getCollection((new Note)->getTable())
            ->aggregate([
                ['$match' => [
                    'uploader_id' => ['$in' => $objectIds],
                    'status' => 'published',
                    'duplicate_of_id' => null,
                    'duplicate_status' => ['$nin' => ['suspected', 'confirmed']],
                ]],
                ['$group' => ['_id' => '$uploader_id', 'count' => ['$sum' => 1]]],
            ]);

        $counts = [];

        foreach ($rows as $row) {
            $counts[(string) $row['_id']] = (int) $row['count'];
        }

        return $counts;
    }

    private function badgesFor(array $userIds): array
    {
        if ($userIds === []) {
            return [];
        }

        $objectIds = array_map(static fn (string $id): ObjectId => new ObjectId($id), $userIds);
        $rows = DB::connection('mongodb')
            ->getCollection((new UserBadge)->getTable())
            ->aggregate([
                ['$match' => ['user_id' => ['$in' => $objectIds]]],
                ['$lookup' => [
                    'from' => (new Badge)->getTable(),
                    'localField' => 'badge_id',
                    'foreignField' => '_id',
                    'as' => 'badge',
                ]],
                ['$unwind' => '$badge'],
                ['$match' => ['badge.is_active' => true]],
                ['$group' => [
                    '_id' => '$user_id',
                    'badges' => ['$push' => ['code' => '$badge.code', 'name' => '$badge.name']],
                ]],
            ]);

        $result = [];

        foreach ($rows as $row) {
            $result[(string) $row['_id']] = array_map(static fn ($badge): array => [
                'code' => (string) $badge['code'],
                'name' => (string) $badge['name'],
            ], (array) $row['badges']);
        }

        return $result;
    }

    private function noteVisible(Note $note, User $viewer): bool
    {
        if ($note->status === 'published') {
            return true;
        }

        return $note->status === 'hidden'
            && ((string) $note->uploader_id === (string) $viewer->getKey() || $viewer->role === 'super_admin');
    }

    private function requestVisible(NoteRequest $request, User $viewer): bool
    {
        if ($request->status !== 'removed') {
            return true;
        }

        return (string) $request->requester_id === (string) $viewer->getKey()
            || ($request->fulfilled_by !== null && (string) $request->fulfilled_by === (string) $viewer->getKey())
            || $viewer->role === 'super_admin';
    }

    private function rows($cursor): array
    {
        $rows = is_array($cursor) ? $cursor : iterator_to_array($cursor, false);

        return array_map(static function ($row): array {
            if ($row instanceof \ArrayObject) {
                return $row->getArrayCopy();
            }

            if (is_array($row)) {
                return $row;
            }

            if (method_exists($row, 'toArray')) {
                return $row->toArray();
            }

            return (array) $row;
        }, $rows);
    }
}
