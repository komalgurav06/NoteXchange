<?php

use App\Http\Controllers\Admin\NoteRequestController as AdminNoteRequestController;
use App\Http\Controllers\NoteRequestController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', 'approved'])->group(function () {
    Route::get('/requests', [NoteRequestController::class, 'index']);
    Route::get('/requests/my', [NoteRequestController::class, 'my']);
    Route::get('/requests/my-upvoted', [NoteRequestController::class, 'myUpvoted']);
    Route::get('/requests/{id}', [NoteRequestController::class, 'show'])->where('id', '[0-9a-fA-F]{24}');
    Route::post('/requests', [NoteRequestController::class, 'store'])->middleware('throttle:60,1');
    Route::put('/requests/{id}/upvote', [NoteRequestController::class, 'upvote'])->where('id', '[0-9a-fA-F]{24}')->middleware('throttle:60,1');
    Route::delete('/requests/{id}/upvote', [NoteRequestController::class, 'removeUpvote'])->where('id', '[0-9a-fA-F]{24}')->middleware('throttle:60,1');
    Route::post('/requests/{id}/fulfill', [NoteRequestController::class, 'fulfill'])->where('id', '[0-9a-fA-F]{24}')->middleware('throttle:60,1');
    Route::post('/requests/{id}/close', [NoteRequestController::class, 'close'])->where('id', '[0-9a-fA-F]{24}')->middleware('throttle:60,1');
});

Route::middleware(['auth:sanctum', 'approved', 'role:super_admin', 'throttle:60,1'])->prefix('admin')->group(function () {
    Route::delete('/requests/{id}', [AdminNoteRequestController::class, 'remove'])->where('id', '[0-9a-fA-F]{24}');
});
