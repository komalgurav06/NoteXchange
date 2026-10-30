<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

Route::get('/health', function () {
    $connected = false;

    try {
        DB::connection('mongodb')->ping();
        DB::connection('mongodb')->getDatabase()->command(['ping' => 1]);
        $connected = true;
    } catch (\Throwable) {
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

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');
