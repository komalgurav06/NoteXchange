<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Services\PointsService;
use Illuminate\Console\Command;

class PointsRecalculateCommand extends Command
{
    protected $signature = 'points:recalculate {--dry-run}';

    protected $description = 'Recompute cached user point totals from points history';

    public function handle(PointsService $points): int
    {
        $dryRun = (bool) $this->option('dry-run');
        $points->setDryRun($dryRun);
        $scanned = 0;
        $drifted = 0;

        User::query()->orderBy('_id')->chunkById(500, function ($users) use ($points, &$scanned, &$drifted): void {
            foreach ($users as $user) {
                $scanned++;
                $total = $points->sumHistoryForUser((string) $user->getKey());

                if ((int) $user->points_total !== $total) {
                    $drifted++;
                    $points->recalculateTotal($user, $total);
                }
            }
        });

        $this->line('users: '.$scanned);
        $this->line($dryRun ? 'drift: '.$drifted : 'fixed: '.$drifted);

        return self::SUCCESS;
    }
}
