<?php

namespace App\Providers;

use App\Services\CloudinaryIdCardStorage;
use App\Services\IdCardStorage;
use App\Services\LocalNoteStorage;
use App\Services\NoteStorage;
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
        $this->app->bind(NoteStorage::class, LocalNoteStorage::class);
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
            return Limit::perHour((int) config('services.registrations_per_hour'))->by($request->ip());
        });

        RateLimiter::for('note-upload', function (Request $request): Limit {
            $key = $request->user()?->getAuthIdentifier() ?? $request->ip();

            return Limit::perHour(20)->by('note-upload|'.$key);
        });

        RateLimiter::for('subject-suggest', function (Request $request): Limit {
            $key = $request->user()?->getAuthIdentifier() ?? $request->ip();

            return Limit::perDay(5)->by('subject-suggest|'.$key);
        });

        RateLimiter::for('comment-create', function (Request $request): array {
            $key = $request->user()?->getAuthIdentifier() ?? $request->ip();

            return [
                Limit::perMinute((int) config('services.comments_per_minute'))->by('comment-create-minute|'.$key),
                Limit::perDay((int) config('services.comments_per_day'))->by('comment-create-day|'.$key),
            ];
        });
    }
}
