<?php

namespace Tests\Feature;

use App\Models\Badge;
use App\Models\UserBadge;
use Carbon\Carbon;
use MongoDB\BSON\ObjectId;
use Tests\Support\InteractsWithPoints;
use Tests\TestCase;

class LeaderboardTest extends TestCase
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

    public function test_index_returns_ranked_entries_safe_fields_and_my_rank(): void
    {
        $viewerDepartment = $this->createNoteDepartment();
        $otherDepartment = $this->createNoteDepartment();
        $viewerSemester = $this->createNoteSemester($viewerDepartment);
        $otherSemester = $this->createNoteSemester($otherDepartment);
        $viewerSubject = $this->createNoteSubject($viewerDepartment, $viewerSemester);
        $otherSubject = $this->createNoteSubject($otherDepartment, $otherSemester);
        $viewer = $this->createNoteUser('student', 'approved', $viewerDepartment, $viewerSemester);
        $peer = $this->createNoteUser('student', 'approved', $viewerDepartment, $viewerSemester);
        $other = $this->createNoteUser('student', 'approved', $otherDepartment, $otherSemester);
        $admin = $this->createNoteUser('super_admin', 'approved', $viewerDepartment, $viewerSemester);
        $note = $this->createNoteRecord($viewer, $viewerSubject, ['title' => 'NTEST leaderboard note']);

        $this->addHistory($viewer, 30, 'note_upload', 'lb:viewer', new ObjectId((string) $viewerDepartment->id), new ObjectId((string) $viewerSubject->id), new ObjectId((string) $note->id));
        $this->addHistory($peer, 30, 'note_upload', 'lb:peer', new ObjectId((string) $viewerDepartment->id), new ObjectId((string) $viewerSubject->id));
        $this->addHistory($other, 10, 'note_upload', 'lb:other', new ObjectId((string) $otherDepartment->id), new ObjectId((string) $otherSubject->id));
        $this->addHistory($admin, 100, 'note_upload', 'lb:admin', new ObjectId((string) $viewerDepartment->id));

        $response = $this->actAsNoteUser($viewer)
            ->getJson('/api/leaderboard')
            ->assertOk();

        $this->assertSame('college', $response->json('meta.scope'));
        $this->assertSame('all', $response->json('meta.period'));
        $this->assertSame(1, $response->json('meta.current_page'));
        $this->assertSame(20, $response->json('meta.per_page'));
        $this->assertSame(3, $response->json('meta.total'));
        $this->assertSame(1, $response->json('meta.last_page'));
        $this->assertSame(1, $response->json('meta.my_rank'));
        $this->assertSame(30, $response->json('meta.my_points'));
        $this->assertCount(3, $response->json('data'));

        $entry = collect($response->json('data'))->firstWhere('user.id', (string) $viewer->id);
        $this->assertNotNull($entry);
        $this->assertSame(1, $entry['rank']);
        $this->assertSame((string) $viewerDepartment->name, $entry['department']['name']);
        $this->assertSame(30, $entry['points']);
        $this->assertSame(1, $entry['notes_count']);
        $this->assertTrue($entry['is_me']);
        $this->assertSame([], $entry['badges']);

        $content = $response->getContent();
        $this->assertStringNotContainsString('@example.com', $content);
        $this->assertStringNotContainsString((string) $viewer->email, $content);
        $this->assertStringNotContainsString('password', $content);
        $this->assertStringNotContainsString('_id', $content);
    }

    public function test_my_rank_is_reported_when_viewer_is_outside_the_requested_page(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $viewer = $this->createNoteUser('student', 'approved', $department, $semester);

        for ($i = 0; $i < 21; $i++) {
            $user = $this->createNoteUser('student', 'approved', $department, $semester);
            $this->addHistory($user, 2, 'note_upload', 'lb:high:'.$i, new ObjectId((string) $department->id), new ObjectId((string) $subject->id));
        }

        $this->addHistory($viewer, 1, 'note_upload', 'lb:low', new ObjectId((string) $department->id), new ObjectId((string) $subject->id));

        $response = $this->actAsNoteUser($viewer)
            ->getJson('/api/leaderboard?page=1')
            ->assertOk();

        $this->assertSame(22, $response->json('meta.my_rank'));
        $this->assertSame(1, $response->json('meta.my_points'));
        $this->assertCount(20, $response->json('data'));
        $this->assertFalse(collect($response->json('data'))->contains('user.id', (string) $viewer->id));
    }

    public function test_department_subject_and_period_filters_use_points_history_fields(): void
    {
        $departmentA = $this->createNoteDepartment();
        $departmentB = $this->createNoteDepartment();
        $semesterA = $this->createNoteSemester($departmentA);
        $semesterB = $this->createNoteSemester($departmentB);
        $subjectA = $this->createNoteSubject($departmentA, $semesterA);
        $subjectB = $this->createNoteSubject($departmentA, $semesterA);
        $subjectC = $this->createNoteSubject($departmentB, $semesterB);
        $viewer = $this->createNoteUser('student', 'approved', $departmentA, $semesterA);
        $peer = $this->createNoteUser('student', 'approved', $departmentA, $semesterA);
        $other = $this->createNoteUser('student', 'approved', $departmentB, $semesterB);
        $old = $this->createNoteUser('student', 'approved', $departmentA, $semesterA);

        $this->addHistory($viewer, 20, 'note_upload', 'filter:viewer', new ObjectId((string) $departmentA->id), new ObjectId((string) $subjectA->id));
        $this->addHistory($peer, 15, 'note_upload', 'filter:peer', new ObjectId((string) $departmentA->id), new ObjectId((string) $subjectB->id));
        $this->addHistory($other, 10, 'note_upload', 'filter:other', new ObjectId((string) $departmentB->id), new ObjectId((string) $subjectC->id));
        $this->addHistory($old, 100, 'note_upload', 'filter:old', new ObjectId((string) $departmentA->id), new ObjectId((string) $subjectA->id), null, null, Carbon::now()->subDays(31));

        $this->actAsNoteUser($viewer)
            ->getJson('/api/leaderboard')
            ->assertOk()
            ->assertJsonPath('meta.total', 4)
            ->assertJsonPath('meta.my_rank', 2);

        $this->actAsNoteUser($viewer)
            ->getJson('/api/leaderboard?scope=department&department_id='.$departmentA->id)
            ->assertOk()
            ->assertJsonPath('meta.scope', 'department')
            ->assertJsonPath('meta.total', 3);

        $this->actAsNoteUser($viewer)
            ->getJson('/api/leaderboard?scope=subject&subject_id='.$subjectA->id)
            ->assertOk()
            ->assertJsonPath('meta.scope', 'subject')
            ->assertJsonPath('meta.total', 2);

        $this->actAsNoteUser($viewer)
            ->getJson('/api/leaderboard?period=30d')
            ->assertOk()
            ->assertJsonPath('meta.period', '30d')
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('meta.my_points', 20);
    }

    public function test_me_returns_ranks_breakdown_badges_history_and_no_sensitive_fields(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $viewer = $this->createNoteUser('student', 'approved', $department, $semester);
        $peer = $this->createNoteUser('student', 'approved', $department, $semester);
        $note = $this->createNoteRecord($viewer, $subject, ['title' => 'NTEST visible history note']);
        $badge = Badge::where('code', 'exam_savior')->firstOrFail();
        $userBadge = new UserBadge;
        $userBadge->forceFill([
            'user_id' => new ObjectId((string) $viewer->id),
            'badge_id' => new ObjectId((string) $badge->id),
            'awarded_at' => Carbon::parse('2026-11-20 10:00:00'),
        ]);
        $userBadge->save();

        $this->addHistory($viewer, 10, 'note_upload', 'me:upload', new ObjectId((string) $department->id), new ObjectId((string) $subject->id), new ObjectId((string) $note->id));
        $this->addHistory($viewer, 2, 'rating', 'me:rating', new ObjectId((string) $department->id), new ObjectId((string) $subject->id), new ObjectId((string) $note->id));
        $this->addHistory($viewer, -1, 'reversal', 'me:reversal', new ObjectId((string) $department->id), new ObjectId((string) $subject->id), new ObjectId((string) $note->id));
        $this->addHistory($peer, 20, 'note_upload', 'me:peer', new ObjectId((string) $department->id), new ObjectId((string) $subject->id));
        $viewer->refresh();

        $response = $this->actAsNoteUser($viewer)
            ->getJson('/api/leaderboard/me')
            ->assertOk();

        $this->assertSame(11, $response->json('data.points_total'));
        $this->assertSame(2, $response->json('data.college_rank'));
        $this->assertSame(2, $response->json('data.department_rank'));
        $this->assertSame(['note_upload' => 10, 'rating' => 2, 'reversal' => -1], $response->json('data.points_by_reason'));
        $this->assertCount(3, $response->json('data.history'));
        $this->assertSame('exam_savior', $response->json('data.badges.0.code'));
        $this->assertSame((string) $badge->name, $response->json('data.badges.0.name'));
        $this->assertSame('NTEST visible history note', $response->json('data.history.0.note.title'));

        $content = $response->getContent();
        $this->assertStringNotContainsString('@example.com', $content);
        $this->assertStringNotContainsString((string) $viewer->email, $content);
        $this->assertStringNotContainsString('password', $content);
        $this->assertStringNotContainsString('dedupe_key', $content);
        $this->assertStringNotContainsString('source_id', $content);
    }

    public function test_me_hides_history_links_to_hidden_notes_not_owned_by_viewer(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $viewer = $this->createNoteUser('student', 'approved', $department, $semester);
        $owner = $this->createNoteUser('student', 'approved', $department, $semester);
        $note = $this->createNoteRecord($owner, $subject, ['title' => 'NTEST hidden history note']);
        $note->forceFill(['status' => 'hidden'])->save();
        $this->addHistory($viewer, 2, 'rating', 'me:hidden', new ObjectId((string) $department->id), new ObjectId((string) $subject->id), new ObjectId((string) $note->id));

        $response = $this->actAsNoteUser($viewer)
            ->getJson('/api/leaderboard/me')
            ->assertOk();

        $this->assertSame('rating', $response->json('data.history.0.reason'));
        $this->assertNull($response->json('data.history.0.note'));
        $this->assertNull($response->json('data.history.0.request'));
    }

    public function test_index_rejects_unauthenticated_suspended_and_malformed_parameters(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $viewer = $this->createNoteUser('student', 'approved', $department, $semester);
        $suspended = $this->createNoteUser('student', 'suspended', $department, $semester);

        $this->getJson('/api/leaderboard')->assertUnauthorized();

        $this->actAsNoteUser($suspended)
            ->getJson('/api/leaderboard')
            ->assertForbidden();

        $this->actAsNoteUser($viewer)->getJson('/api/leaderboard?scope[]=college')->assertUnprocessable();
        $this->actAsNoteUser($viewer)->getJson('/api/leaderboard?unexpected=1')->assertUnprocessable();
        $this->actAsNoteUser($viewer)->getJson('/api/leaderboard?scope=department')->assertUnprocessable();
        $this->actAsNoteUser($viewer)->getJson('/api/leaderboard?scope=subject')->assertUnprocessable();
        $this->actAsNoteUser($viewer)->getJson('/api/leaderboard?department_id[]='.$department->id)->assertUnprocessable();
        $this->actAsNoteUser($viewer)->getJson('/api/leaderboard?page=0')->assertUnprocessable();
        $this->actAsNoteUser($viewer)->getJson('/api/leaderboard?page=6')->assertUnprocessable();
        $this->actAsNoteUser($viewer)->getJson('/api/leaderboard?page=abc')->assertUnprocessable();
        $this->actAsNoteUser($viewer)->getJson('/api/leaderboard?department_id=not-an-object-id')->assertUnprocessable();
        $this->actAsNoteUser($viewer)->getJson('/api/leaderboard?period=7d')->assertUnprocessable();
        $this->actAsNoteUser($viewer)->getJson('/api/leaderboard?scope=unknown')->assertUnprocessable();
    }
}
