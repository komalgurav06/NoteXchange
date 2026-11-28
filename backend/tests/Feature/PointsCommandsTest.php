<?php

namespace Tests\Feature;

use App\Models\Badge;
use App\Models\Note;
use App\Models\NoteRequest;
use App\Models\Notification;
use App\Models\PointsHistory;
use App\Models\Rating;
use App\Models\Subject;
use App\Models\User;
use App\Models\UserBadge;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use MongoDB\BSON\ObjectId;
use Tests\Support\InteractsWithPoints;
use Tests\TestCase;

class PointsCommandsTest extends TestCase
{
    use InteractsWithPoints;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpPointsEnvironment();
    }

    protected function tearDown(): void
    {
        $this->tearDownPointsEnvironment();
        parent::tearDown();
    }

    public function test_backfill_dry_run_reports_counts_without_writing(): void
    {
        [$owner, $note] = $this->noteWithOwner();
        $this->createRating($note, 5);
        $this->fulfilledRequest($owner, $note, 'dry');

        $this->artisan('points:backfill', ['--dry-run' => true])
            ->expectsOutput('notes: 1')
            ->expectsOutput('ratings: 1')
            ->expectsOutput('requests: 1')
            ->assertExitCode(0);

        $this->assertSame(0, PointsHistory::count());
        $this->assertSame(0, UserBadge::count());
        $this->assertSame(0, $this->pointsOf($owner));
    }

    public function test_backfill_is_idempotent_and_recomputes_totals_and_badges(): void
    {
        [$owner, $subject] = $this->ownerAndSubject();
        $badge = Badge::where('code', 'exam_savior')->firstOrFail();

        for ($i = 0; $i < 3; $i++) {
            $note = $this->createNoteRecord($owner, $subject, ['title' => 'NTEST backfill note '.$i]);
            $this->createRating($note, 5);
            $this->fulfilledRequest($owner, $note, 'backfill-'.$i);
        }

        $this->artisan('points:backfill')
            ->expectsOutput('notes: 3')
            ->expectsOutput('ratings: 3')
            ->expectsOutput('requests: 3')
            ->assertExitCode(0);

        $owner->refresh();
        $this->assertSame(81, $this->pointsOf($owner));
        $this->assertSame(81, $this->historySumFor($owner));
        $this->assertSame(9, PointsHistory::count());
        $this->assertSame(1, UserBadge::where('user_id', new ObjectId((string) $owner->id))
            ->where('badge_id', new ObjectId((string) $badge->id))
            ->count());
        $this->assertSame(1, Notification::where('type', 'badge_awarded')->where('user_id', new ObjectId((string) $owner->id))->count());

        $this->artisan('points:backfill')
            ->expectsOutput('notes: 0')
            ->expectsOutput('ratings: 0')
            ->expectsOutput('requests: 0')
            ->assertExitCode(0);

        $owner->refresh();
        $this->assertSame(81, $this->pointsOf($owner));
        $this->assertSame(9, PointsHistory::count());
        $this->assertSame(1, UserBadge::count());
    }

    public function test_recalculate_dry_run_reports_drift_without_fixing(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $user = $this->createNoteUser('student', 'approved', $department, $semester);
        $this->addHistory($user, 10, 'note_upload', 'recalc:dry', new ObjectId((string) $department->id));
        $this->forcePointsTotal($user, 99);

        $this->artisan('points:recalculate', ['--dry-run' => true])
            ->expectsOutputToContain('drift: 1')
            ->assertExitCode(0);

        $this->assertSame(99, $this->pointsOf($user));
    }

    public function test_recalculate_fixes_cached_totals_from_history(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $user = $this->createNoteUser('student', 'approved', $department, $semester);
        $this->addHistory($user, 10, 'note_upload', 'recalc:fix', new ObjectId((string) $department->id));
        $this->addHistory($user, -2, 'reversal', 'recalc:reverse', new ObjectId((string) $department->id));
        $this->forcePointsTotal($user, 99);

        $this->artisan('points:recalculate')
            ->expectsOutputToContain('fixed: 1')
            ->assertExitCode(0);

        $user->refresh();
        $this->assertSame(8, $this->pointsOf($user));
        $this->assertSame(8, $this->historySumFor($user));
    }

    public function test_backfill_ignores_copies_hidden_notes_and_unfulfilled_requests(): void
    {
        [$owner, $subject] = $this->ownerAndSubject();
        $copy = $this->createNoteRecord($owner, $subject, [
            'title' => 'NTEST backfill copy',
            'status' => 'published',
            'duplicate_of_id' => new ObjectId,
            'duplicate_status' => 'suspected',
        ]);
        $hidden = $this->createNoteRecord($owner, $subject, [
            'title' => 'NTEST backfill hidden',
            'status' => 'hidden',
        ]);
        $this->createRating($copy, 5);
        $request = $this->createPointRequest($this->createNoteUser(), $subject, [
            'topic' => 'NTEST backfill unfulfilled',
        ]);
        $request->forceFill([
            'status' => 'fulfilled',
            'fulfilled_by' => new ObjectId((string) $owner->id),
            'fulfilled_note_id' => new ObjectId((string) $hidden->id),
            'fulfilled_at' => Carbon::now(),
        ])->save();

        $this->artisan('points:backfill')
            ->expectsOutput('notes: 0')
            ->expectsOutput('ratings: 0')
            ->expectsOutput('requests: 0')
            ->assertExitCode(0);

        $this->assertSame(0, PointsHistory::count());
        $this->assertSame(0, $this->pointsOf($owner));
    }

    private function noteWithOwner(): array
    {
        [$owner, $subject] = $this->ownerAndSubject();

        return [$owner, $this->createNoteRecord($owner, $subject, ['title' => 'NTEST command note'])];
    }

    private function ownerAndSubject(): array
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $owner = $this->createNoteUser('student', 'approved', $department, $semester);

        return [$owner, $subject];
    }

    private function createRating(Note $note, int $value): Rating
    {
        $rating = new Rating;
        $rating->forceFill([
            'note_id' => new ObjectId((string) $note->id),
            'user_id' => new ObjectId((string) $this->createNoteUser()->id),
            'value' => $value,
            'status' => 'active',
        ]);
        $rating->save();

        return $rating;
    }

    private function fulfilledRequest(User $fulfiller, Note $note, string $suffix): NoteRequest
    {
        $subject = Subject::whereKey($note->subject_id)->firstOrFail();
        $request = $this->createPointRequest($this->createNoteUser(), $subject, [
            'topic' => 'NTEST command request '.$suffix,
            'created_at' => Carbon::now()->subMinute(),
        ]);
        $request->forceFill([
            'status' => 'fulfilled',
            'fulfilled_note_id' => new ObjectId((string) $note->id),
            'fulfilled_by' => new ObjectId((string) $fulfiller->id),
            'fulfilled_at' => Carbon::now(),
        ])->save();

        return $request;
    }

    private function forcePointsTotal(User $user, int $points): void
    {
        DB::connection('mongodb')->getCollection('users')->updateOne(
            ['_id' => new ObjectId((string) $user->id)],
            ['$set' => ['points_total' => $points]],
        );
    }
}
