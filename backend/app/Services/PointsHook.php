<?php

namespace App\Services;

use Illuminate\Support\Facades\Log;
use Throwable;

class PointsHook
{
    public static function run(callable $callback): void
    {
        try {
            $callback();
        } catch (Throwable $exception) {
            Log::error('Points hook failed: '.get_class($exception));
        }
    }
}
