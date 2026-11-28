<?php

namespace App\Http\Controllers;

use App\Http\Requests\Rating\UpdateRatingRequest;
use App\Models\Note;
use App\Models\Rating;
use App\Services\PointsHook;
use App\Services\PointsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use MongoDB\BSON\ObjectId;
use MongoDB\BSON\UTCDateTime;
use MongoDB\Driver\Exception\BulkWriteException;

class RatingController extends Controller
{
    public function __construct(private readonly PointsService $points) {}

    public function update(UpdateRatingRequest $request, string $id): JsonResponse
    {
        $note = $this->findPublishedNote($id);
        $user = $request->user();

        if ((string) $note->uploader_id === (string) $user->getKey()) {
            abort(403, 'You cannot rate your own note.');
        }

        $noteId = new ObjectId((string) $note->id);
        $userId = new ObjectId((string) $user->getKey());
        $value = (int) $request->validated('value');
        $now = new UTCDateTime;

        $filter = [
            'note_id' => $noteId,
            'user_id' => $userId,
        ];
        $update = [
            '$set' => [
                'value' => $value,
                'status' => 'active',
                'updated_at' => $now,
            ],
            '$setOnInsert' => [
                'created_at' => $now,
            ],
        ];

        $collection = DB::connection('mongodb')->getCollection('ratings');

        try {
            $collection->updateOne($filter, $update, ['upsert' => true]);
        } catch (BulkWriteException $exception) {
            if ($exception->getCode() !== 11000) {
                throw $exception;
            }

            $collection->updateOne($filter, $update);
        }

        $rating = Rating::where('note_id', $noteId)
            ->where('user_id', $userId)
            ->where('status', 'active')
            ->first();

        if ($rating !== null) {
            PointsHook::run(fn () => $this->points->syncRating($rating, $note, $value));
        }

        $summary = $this->recompute($noteId);

        return $this->ratingResponse($value, $summary);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $note = $this->findPublishedNote($id);
        $user = $request->user();
        $noteId = new ObjectId((string) $note->id);

        $rating = Rating::where('note_id', $noteId)
            ->where('user_id', new ObjectId((string) $user->getKey()))
            ->first();

        abort_if($rating === null, 404, 'Rating not found.');

        PointsHook::run(fn () => $this->points->syncRating($rating, $note, 0));

        $rating->delete();

        $summary = $this->recompute($noteId);

        return $this->ratingResponse(null, $summary);
    }

    private function findPublishedNote(string $id): Note
    {
        if (! preg_match('/^[a-f0-9]{24}$/i', $id)) {
            abort(404, 'Note not found.');
        }

        $note = Note::whereKey(new ObjectId($id))
            ->where('status', 'published')
            ->first();

        abort_if($note === null, 404, 'Note not found.');

        return $note;
    }

    /**
     * @return array{count: int, sum: int, average: float}
     */
    private function recompute(ObjectId $noteId): array
    {
        $rows = Rating::raw(function ($collection) use ($noteId) {
            return $collection->aggregate([
                [
                    '$match' => [
                        'note_id' => $noteId,
                        'status' => 'active',
                    ],
                ],
                [
                    '$group' => [
                        '_id' => null,
                        'count' => ['$sum' => 1],
                        'sum' => ['$sum' => '$value'],
                    ],
                ],
            ]);
        });

        $count = 0;
        $sum = 0;

        foreach ($rows as $row) {
            $count = (int) $row['count'];
            $sum = (int) $row['sum'];
            break;
        }

        $average = $count === 0 ? 0.0 : round($sum / $count, 2);

        Note::whereKey($noteId)->update([
            'rating_count' => $count,
            'rating_sum' => $sum,
            'rating_average' => $average,
        ]);

        return [
            'count' => $count,
            'sum' => $sum,
            'average' => $average,
        ];
    }

    /**
     * @param  array{count: int, sum: int, average: float}  $summary
     */
    private function ratingResponse(?int $myRating, array $summary): JsonResponse
    {
        return response()->json([
            'data' => [
                'my_rating' => $myRating,
                'rating_count' => $summary['count'],
                'rating_average' => $summary['average'],
            ],
        ]);
    }
}
