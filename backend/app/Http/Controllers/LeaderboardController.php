<?php

namespace App\Http\Controllers;

use App\Http\Requests\Leaderboard\IndexLeaderboardRequest;
use App\Http\Resources\Leaderboard\LeaderboardEntryResource;
use App\Http\Resources\Leaderboard\MyLeaderboardResource;
use App\Services\LeaderboardService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LeaderboardController extends Controller
{
    public function __construct(private readonly LeaderboardService $leaderboard) {}

    public function index(IndexLeaderboardRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $result = $this->leaderboard->board(
            $request->user(),
            $validated['scope'] ?? 'college',
            $validated['department_id'] ?? null,
            $validated['subject_id'] ?? null,
            $validated['period'] ?? 'all',
            (int) ($validated['page'] ?? 1),
        );

        return LeaderboardEntryResource::collection($result['entries'])
            ->additional(['meta' => $result['meta']])
            ->response();
    }

    public function me(Request $request): JsonResponse
    {
        $result = $this->leaderboard->me($request->user());

        return response()->json([
            'data' => (new MyLeaderboardResource($result))->resolve($request),
        ]);
    }
}
