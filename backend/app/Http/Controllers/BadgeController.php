<?php

namespace App\Http\Controllers;

use App\Http\Resources\Leaderboard\BadgeResource;
use App\Services\LeaderboardService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BadgeController extends Controller
{
    public function __construct(private readonly LeaderboardService $leaderboard) {}

    public function index(Request $request): JsonResponse
    {
        return response()->json([
            'data' => BadgeResource::collection($this->leaderboard->badges())->resolve($request),
        ]);
    }
}
