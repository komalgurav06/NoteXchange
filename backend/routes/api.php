<?php

use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\Auth\RegistrationController;
use App\Http\Controllers\DepartmentController;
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

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);
    Route::get('/user', [AuthController::class, 'me']);
});
