<?php

use App\Http\Controllers\Admin\AdminSubjectController;
use App\Http\Controllers\Admin\AdminUserController;
use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\Auth\RegistrationController;
use App\Http\Controllers\BadgeController;
use App\Http\Controllers\CommentController;
use App\Http\Controllers\DepartmentController;
use App\Http\Controllers\LeaderboardController;
use App\Http\Controllers\NoteController;
use App\Http\Controllers\RatingController;
use App\Http\Controllers\SubjectController;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

Route::get('/health', function () {
    $connected = false;

    try {
        DB::connection('mongodb')->ping();
        DB::connection('mongodb')->getDatabase()->command(['ping' => 1]);
        $connected = true;
    } catch (Throwable) {
        $connected = false;
    }

    return response()->json([
        'status' => $connected ? 'ok' : 'error',
        'database' => [
            'driver' => 'mongodb',
            'connected' => $connected,
        ],
    ], $connected ? 200 : 503);
});

Route::get('/departments', [DepartmentController::class, 'index']);

Route::post('/register', [RegistrationController::class, 'store'])->middleware('throttle:registration');

Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login');

Route::middleware(['auth:sanctum', 'approved'])->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);
    Route::get('/user', [AuthController::class, 'me']);

    Route::get('/subjects', [SubjectController::class, 'index']);
    Route::post('/subjects/suggest', [SubjectController::class, 'suggest'])->middleware('throttle:subject-suggest');

    Route::middleware('throttle:60,1')->group(function () {
        Route::get('/my/notes', [NoteController::class, 'myNotes']);

        Route::get('/notes', [NoteController::class, 'index']);
        Route::post('/notes', [NoteController::class, 'store'])->middleware('throttle:note-upload');
        Route::get('/notes/{id}', [NoteController::class, 'show'])
            ->where('id', '[0-9a-fA-F]{24}');
        Route::get('/notes/{id}/copies', [NoteController::class, 'copies'])
            ->where('id', '[0-9a-fA-F]{24}');
        Route::get('/notes/{id}/file', [NoteController::class, 'file'])
            ->where('id', '[0-9a-fA-F]{24}');
        Route::get('/notes/{id}/download', [NoteController::class, 'download'])
            ->where('id', '[0-9a-fA-F]{24}');
        Route::put('/notes/{id}/rating', [RatingController::class, 'update'])
            ->where('id', '[0-9a-fA-F]{24}');
        Route::delete('/notes/{id}/rating', [RatingController::class, 'destroy'])
            ->where('id', '[0-9a-fA-F]{24}');
        Route::get('/notes/{id}/comments', [CommentController::class, 'index'])
            ->where('id', '[0-9a-fA-F]{24}');
        Route::post('/notes/{id}/comments', [CommentController::class, 'store'])
            ->middleware('throttle:comment-create')
            ->where('id', '[0-9a-fA-F]{24}');
        Route::patch('/notes/{id}', [NoteController::class, 'update'])
            ->where('id', '[0-9a-fA-F]{24}');
        Route::delete('/notes/{id}', [NoteController::class, 'destroy'])
            ->where('id', '[0-9a-fA-F]{24}');
        Route::patch('/comments/{id}', [CommentController::class, 'update'])
            ->where('id', '[0-9a-fA-F]{24}');
        Route::delete('/comments/{id}', [CommentController::class, 'destroy'])
            ->where('id', '[0-9a-fA-F]{24}');
    });

    Route::middleware('throttle:'.config('points.leaderboard.throttle_per_minute').',1')->group(function () {
        Route::get('/leaderboard', [LeaderboardController::class, 'index']);
        Route::get('/leaderboard/me', [LeaderboardController::class, 'me']);
        Route::get('/badges', [BadgeController::class, 'index']);
    });

    Route::prefix('admin')->middleware(['role:super_admin', 'throttle:60,1'])->group(function () {
        Route::get('/subjects', [AdminSubjectController::class, 'index']);
        Route::post('/subjects', [AdminSubjectController::class, 'store']);
        Route::post('/subjects/{id}/approve', [AdminSubjectController::class, 'approve'])
            ->where('id', '[0-9a-fA-F]{24}');
        Route::post('/subjects/{id}/reject', [AdminSubjectController::class, 'reject'])
            ->where('id', '[0-9a-fA-F]{24}');
        Route::patch('/subjects/{id}', [AdminSubjectController::class, 'update'])
            ->where('id', '[0-9a-fA-F]{24}');

        Route::get('/registrations', [AdminUserController::class, 'index']);
        Route::get('/registrations/{id}', [AdminUserController::class, 'show'])
            ->where('id', '[0-9a-fA-F]{24}');
        Route::get('/users/{id}/id-card', [AdminUserController::class, 'idCard'])
            ->where('id', '[0-9a-fA-F]{24}');
        Route::post('/users/{id}/approve', [AdminUserController::class, 'approve'])
            ->where('id', '[0-9a-fA-F]{24}');
        Route::post('/users/{id}/reject', [AdminUserController::class, 'reject'])
            ->where('id', '[0-9a-fA-F]{24}');
        Route::post('/users/{id}/suspend', [AdminUserController::class, 'suspend'])
            ->where('id', '[0-9a-fA-F]{24}');
        Route::post('/users/{id}/reactivate', [AdminUserController::class, 'reactivate'])
            ->where('id', '[0-9a-fA-F]{24}');
    });
});

require __DIR__.'/requests_add.php';
require __DIR__.'/notifications_add.php';
