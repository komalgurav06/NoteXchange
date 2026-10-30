<?php

namespace App\Providers;

use App\Services\CloudinaryIdCardStorage;
use App\Services\IdCardStorage;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(IdCardStorage::class, CloudinaryIdCardStorage::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('login', function (Request $request): Limit {
            $email = is_string($request->input('email'))
                ? strtolower(trim($request->input('email')))
                : '';

            return Limit::perMinute(5)->by($email.'|'.$request->ip());
        });

        RateLimiter::for('registration', function (Request $request): Limit {
            return Limit::perHour(5)->by($request->ip());
        });
    }
}
