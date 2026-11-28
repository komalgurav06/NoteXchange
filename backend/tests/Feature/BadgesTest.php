<?php

namespace Tests\Feature;

use App\Models\Badge;
use App\Models\Notification;
use App\Models\PointsHistory;
use App\Models\User;
use App\Models\UserBadge;
use App\Services\PointsService;
use Carbon\Carbon;
use MongoDB\BSON\ObjectId;
use Tests\Support\InteractsWithPoints;
use Tests\TestCase;

class BadgesTest extends TestCase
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

    public function test_exam_savior_is_awarded_once_after_three_fulfilled_requests(): void
    {
        [$fulfiller, $subject] = $this->fulfillerAndSubject();
        $badge = Badge::where('code', 'exam_savior')->firstOrFail();

        for ($i = 0; $i < 4; $i++) {
            $requester = $this->createNoteUser();
            $request = $this->createPointRequest($requester, $subject, [
                'topic' => 'NREQ exam savior '.$i,
                'created_at' => Carbon::now()->subMinutes(20 - $i),
            ]);
            $note = $this->createNoteRecord($fulfiller, $subject, [
                'title' => 'NTEST exam savior note '.$i,
                'created_at' => Carbon::now()->subMinutes(19 - $i),
            ]);

            $this->actAsNoteUser($fulfiller)
                ->postJson('/api/requests/'.$request->id.'/fulfill', ['note_id' => (string) $note->id])
                ->assertOk();

            $expected = $i >= 2 ? 1 : 0;
            $this->assertSame($expected, UserBadge::where('user_id', new ObjectId((string) $fulfiller->id))
                ->where('badge_id', new ObjectId((string) $badge->id))
                ->count());
        }

        $this->assertSame(1, UserBadge::count());
        $notifications = Notification::where('type', 'badge_awarded')->get();
        $this->assertCount(1, $notifications);
        $this->assertSame('exam_savior', $notifications->first()->data['badge_code']);
        $this->assertSame(['badge_code' => 'exam_savior'], $notifications->first()->data);
        $this->assertSame('badge:'.(string) $badge->id.':user:'.(string) $fulfiller->id, $notifications->first()->dedupe_key);
        $this->assertSame(60, $this->pointsOf($fulfiller));
        $this->assertSame($this->historySumFor($fulfiller), $this->pointsOf($fulfiller));
    }

    public function test_consistent_contributor_needs_three_different_calendar_weeks(): void
    {
        [$owner, $subject] = $this->fulfillerAndSubject();
        $service = app(PointsService::class);
        $weeks = [
            Carbon::parse('2026-11-02 09:00:00'),
            Carbon::parse('2026-11-02 12:00:00'),
            Carbon::parse('2026-11-09 09:00:00'),
            Carbon::parse('2026-11-16 09:00:00'),
        ];

        foreach ($weeks as $index => $week) {
            $note = $this->createNoteRecord($owner, $subject, [
                'title' => 'NTEST week note '.$index,
                'created_at' => $week,
                'published_at' => $week,
                'updated_at' => $week,
            ]);
            $service->awardNoteUpload($note);

            $expected = $index === 3 ? 1 : 0;
            $this->assertSame($expected, UserBadge::where('user_id', new ObjectId((string) $owner->id))->count());
        }

        $this->assertSame(40, $this->pointsOf($owner));
        $this->assertSame(1, UserBadge::count());
        $this->assertSame(1, Notification::where('type', 'badge_awarded')->count());
        $this->assertSame('consistent_contributor', Notification::where('type', 'badge_awarded')->first()->data['badge_code']);
    }

    public function test_subject_expert_requires_three_notes_five_ratings_and_average_four(): void
    {
        [$owner, $subject] = $this->fulfillerAndSubject();
        $otherSubject = $this->createNoteSubject($subject->department, $subject->semester);
        $service = app(PointsService::class);

        foreach ([0, 1] as $index) {
            $service->awardNoteUpload($this->ratedNote($owner, $subject, 'good-'.$index, 8, 2));
        }

        $this->assertSame(0, UserBadge::where('user_id', new ObjectId((string) $owner->id))->count());

        $service->awardNoteUpload($this->ratedNote($owner, $subject, 'good-2', 8, 2));

        $this->assertSame(1, UserBadge::where('badge_id', new ObjectId((string) Badge::where('code', 'subject_expert')->firstOrFail()->id))->count());
        $this->assertSame(1, Notification::where('type', 'badge_awarded')->count());
        $this->assertSame('subject_expert', Notification::where('type', 'badge_awarded')->first()->data['badge_code']);

        $lowOwner = $this->createNoteUser('student', 'approved', $subject->department, $subject->semester);

        foreach ([0, 1, 2] as $index) {
            $service->awardNoteUpload($this->ratedNote($lowOwner, $subject, 'low-'.$index, 7, 2));
        }

        $service->awardNoteUpload($this->ratedNote($lowOwner, $otherSubject, 'other', 10, 3));

        $this->assertSame(0, UserBadge::where('user_id', new ObjectId((string) $lowOwner->id))->count());
        $this->assertSame(0, PointsHistory::where('reason', 'reversal')->count());
    }

    public function test_badges_endpoint_returns_only_active_badges_with_safe_fields(): void
    {
        $viewer = $this->createNoteUser();
        Badge::where('code', 'consistent_contributor')->firstOrFail()->forceFill(['is_active' => false])->save();

        $response = $this->actAsNoteUser($viewer)
            ->getJson('/api/badges')
            ->assertOk();

        $this->assertCount(2, $response->json('data'));
        $this->assertSame(['exam_savior', 'subject_expert'], collect($response->json('data'))->pluck('code')->all());

        foreach ($response->json('data') as $badge) {
            $this->assertArrayHasKey('code', $badge);
            $this->assertArrayHasKey('name', $badge);
            $this->assertArrayHasKey('description', $badge);
            $this->assertArrayHasKey('how_to_earn', $badge);
            $this->assertArrayNotHasKey('is_active', $badge);
            $this->assertArrayNotHasKey('sort_order', $badge);
        }

        $this->assertStringNotContainsString('@example.com', $response->getContent());
        $this->assertStringNotContainsString('sort_order', $response->getContent());
    }

    private function fulfillerAndSubject(): array
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $user = $this->createNoteUser('student', 'approved', $department, $semester);

        return [$user, $subject];
    }

    private function ratedNote(User $owner, $subject, string $suffix, int $sum, int $count)
    {
        return $this->createNoteRecord($owner, $subject, [
            'title' => 'NTEST subject expert '.$suffix,
            'rating_count' => $count,
            'rating_sum' => $sum,
            'rating_average' => round($sum / $count, 2),
        ]);
    }
}
