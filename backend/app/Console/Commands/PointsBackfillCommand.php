<?php

namespace App\Console\Commands;

use App\Models\Note;
use App\Models\NoteRequest;
use App\Models\Rating;
use App\Models\User;
use App\Services\BadgeService;
use App\Services\PointsService;
use Illuminate\Console\Command;

class PointsBackfillCommand extends Command
{
    protected $signature = 'points:backfill {--dry-run}';

    protected $description = 'Build missing points history and recompute totals and badges';

    public function handle(PointsService $points, BadgeService $badges): int
    {
        $points->setDryRun(true);
        $this->awardNotes($points);
        $notes = $points->dryRunWrites();
        $points->setDryRun(true);
        $this->awardRatings($points);
        $ratings = $points->dryRunWrites();
        $points->setDryRun(true);
        $this->awardRequests($points);
        $requests = $points->dryRunWrites();

        if ($this->option('dry-run')) {
            $this->line('notes: '.$notes);
            $this->line('ratings: '.$ratings);
            $this->line('requests: '.$requests);

            return self::SUCCESS;
        }

        $points->setDryRun(false);
        $this->awardNotes($points);
        $this->awardRatings($points);
        $this->awardRequests($points);

        User::query()->orderBy('_id')->chunkById(500, function ($users) use ($points, $badges): void {
            foreach ($users as $user) {
                $points->recalculateTotal($user);
                $badges->evaluate($user);
            }
        });

        $this->line('notes: '.$notes);
        $this->line('ratings: '.$ratings);
        $this->line('requests: '.$requests);

        return self::SUCCESS;
    }

    private function awardNotes(PointsService $points): void
    {
        Note::where('status', 'published')
            ->whereNull('duplicate_of_id')
            ->whereNotIn('duplicate_status', ['suspected', 'confirmed'])
            ->orderBy('_id')
            ->chunkById(500, function ($notes) use ($points): void {
                foreach ($notes as $note) {
                    $points->awardNoteUpload($note);
                }
            });
    }

    private function awardRatings(PointsService $points): void
    {
        Rating::where('status', 'active')
            ->orderBy('_id')
            ->chunkById(500, function ($ratings) use ($points): void {
                foreach ($ratings as $rating) {
                    $note = Note::whereKey($rating->note_id)->first();

                    if ($note !== null) {
                        $points->syncRating($rating, $note);
                    }
                }
            });
    }

    private function awardRequests(PointsService $points): void
    {
        NoteRequest::where('status', 'fulfilled')
            ->whereNotNull('fulfilled_note_id')
            ->orderBy('_id')
            ->chunkById(500, function ($requests) use ($points): void {
                foreach ($requests as $request) {
                    $note = Note::whereKey($request->fulfilled_note_id)->first();

                    if ($note !== null && $note->status === 'published') {
                        $points->awardRequestFulfilled($request, $note);
                    }
                }
            });
    }
}
