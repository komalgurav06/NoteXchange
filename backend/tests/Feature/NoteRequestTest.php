<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\NoteRequest;
use App\Models\Notification;
use App\Models\RequestUpvote;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use MongoDB\BSON\ObjectId;
use Tests\Support\InteractsWithNotes;
use Tests\TestCase;

class NoteRequestTest extends TestCase
{
    use InteractsWithNotes;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpNoteEnvironment();
        DB::connection('mongodb')->table('requests')->delete();
        DB::connection('mongodb')->table('request_upvotes')->delete();
        DB::connection('mongodb')->table('notifications')->delete();
        DB::connection('mongodb')->table('audit_logs')->delete();
        RateLimiter::clear('requests:store:'.Str::random());
    }

    protected function tearDown(): void
    {
        DB::connection('mongodb')->table('requests')->delete();
        DB::connection('mongodb')->table('request_upvotes')->delete();
        DB::connection('mongodb')->table('notifications')->delete();
        DB::connection('mongodb')->table('audit_logs')->delete();
        $this->tearDownNoteEnvironment();
        parent::tearDown();
    }

    private function createRequestRecord(User $requester, Subject $subject, array $overrides = []): NoteRequest
    {
        $topic = $overrides['topic'] ?? 'Need NREQ notes '.Str::upper(Str::random(8));
        $createdAt = $overrides['created_at'] ?? now();

        $noteRequest = new NoteRequest;
        $noteRequest->fill([
            'topic' => $topic,
            'description' => $overrides['description'] ?? 'Description for generated note request used by tests.',
        ]);
        $noteRequest->forceFill(array_merge([
            'topic_normalized' => mb_strtolower(preg_replace('/\s+/u', ' ', trim($topic)) ?? ''),
            'requester_id' => new ObjectId((string) $requester->id),
            'department_id' => new ObjectId((string) $subject->department_id),
            'semester_id' => new ObjectId((string) $subject->semester_id),
            'subject_id' => new ObjectId((string) $subject->id),
            'status' => 'open',
            'upvote_count' => 0,
            'created_at' => $createdAt,
            'updated_at' => $createdAt,
        ], $overrides));
        $noteRequest->save();

        return $noteRequest;
    }

    private function clearStoreLimit(User $user): void
    {
        RateLimiter::clear('requests:store:'.(string) $user->id.':'.Carbon::now()->format('Ymd'));
    }

    private function responseIds($response): array
    {
        return collect($response->json('data'))->pluck('id')->all();
    }

    private function queryCountFor(callable $callback): int
    {
        $connection = DB::connection('mongodb');
        $connection->flushQueryLog();
        $connection->enableQueryLog();

        try {
            $callback();

            return count($connection->getQueryLog());
        } finally {
            $connection->disableQueryLog();
            $connection->flushQueryLog();
        }
    }

    private function assertSafeRequestPayload($response): void
    {
        $content = $response->getContent();

        foreach ([
            '@example.com',
            'requester_id',
            'department_id',
            'semester_id',
            'subject_id',
            'topic_normalized',
            'fulfilled_note_id',
            'fulfilled_by',
            'closed_at',
            'updated_at',
            'removal_reason',
            'removed_by',
            'file_path',
            'file_hash',
            'file_disk',
            'original_filename',
            'subject_name',
            'uploader_name',
            'suggestion_status',
            'duplicate_status',
        ] as $forbidden) {
            $this->assertStringNotContainsString($forbidden, $content);
        }
    }

    private function assertNestedRequestTaxonomy(array $row, $department, $semester, $subject): void
    {
        $this->assertSame([
            'id' => (string) $department->id,
            'code' => $department->code,
            'name' => $department->name,
        ], $row['department']);
        $this->assertSame([
            'id' => (string) $semester->id,
            'number' => $semester->number,
            'label' => $semester->label,
        ], $row['semester']);
        $this->assertSame([
            'id' => (string) $subject->id,
            'code' => $subject->code,
            'name' => $subject->name,
        ], $row['subject']);
    }

    public function test_create_request_without_description_stores_null(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $user = $this->createNoteUser();
        $this->clearStoreLimit($user);

        $missing = $this->actAsNoteUser($user)
            ->post('/api/requests', [
                'topic' => 'Need NREQ without description',
                'subject_id' => (string) $subject->id,
            ], ['Accept' => 'application/json'])
            ->assertStatus(201);

        $this->assertNull($missing->json('data.description'));

        $blank = $this->actAsNoteUser($user)
            ->post('/api/requests', [
                'topic' => 'Need NREQ blank description',
                'description' => " \t\n ",
                'subject_id' => (string) $subject->id,
            ], ['Accept' => 'application/json'])
            ->assertStatus(201);

        $this->assertNull($blank->json('data.description'));
        $this->assertSame(2, NoteRequest::count());
        $this->assertSame([null, null], NoteRequest::orderBy('created_at')->pluck('description')->all());
    }

    public function test_create_request_rejects_long_or_control_character_description(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $user = $this->createNoteUser();

        foreach ([
            str_repeat('b', 501),
            "Description with \x01 control char",
            "Description with\nnewline",
        ] as $description) {
            $this->actAsNoteUser($user)
                ->post('/api/requests', [
                    'topic' => 'Need NREQ invalid description',
                    'description' => $description,
                    'subject_id' => (string) $subject->id,
                ], ['Accept' => 'application/json'])
                ->assertStatus(422);
        }

        $this->assertSame(0, NoteRequest::count());
    }

    public function test_safe_resource_shape_and_is_mine_across_read_endpoints(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $voter = $this->createNoteUser();
        $requester = $this->createNoteUser();

        $own = $this->createRequestRecord($voter, $subject, [
            'topic' => 'NREQ shape own request',
        ]);
        $other = $this->createRequestRecord($requester, $subject, [
            'topic' => 'NREQ shape other request',
        ]);

        $this->actAsNoteUser($voter)
            ->putJson('/api/requests/'.(string) $other->_id.'/upvote')
            ->assertOk();

        $list = $this->actAsNoteUser($voter)->getJson('/api/requests')->assertOk();
        $rows = collect($list->json('data'))->keyBy('id');

        $this->assertTrue($rows[(string) $own->_id]['is_mine']);
        $this->assertFalse($rows[(string) $other->_id]['is_mine']);
        $this->assertFalse($rows[(string) $own->_id]['my_upvoted']);
        $this->assertTrue($rows[(string) $other->_id]['my_upvoted']);
        $this->assertSame([
            'id' => (string) $voter->id,
            'name' => $voter->name,
        ], $rows[(string) $own->_id]['requester']);

        foreach ([$own, $other] as $noteRequest) {
            $this->assertNestedRequestTaxonomy($rows[(string) $noteRequest->_id], $department, $semester, $subject);
        }

        $show = $this->actAsNoteUser($voter)
            ->getJson('/api/requests/'.(string) $own->_id)
            ->assertOk();
        $this->assertTrue($show->json('data.is_mine'));
        $this->assertNestedRequestTaxonomy($show->json('data'), $department, $semester, $subject);

        $my = $this->actAsNoteUser($voter)->getJson('/api/requests/my')->assertOk();
        $this->assertTrue($my->json('data.0.is_mine'));
        $this->assertNestedRequestTaxonomy($my->json('data.0'), $department, $semester, $subject);

        $myUpvoted = $this->actAsNoteUser($voter)->getJson('/api/requests/my-upvoted')->assertOk();
        $this->assertFalse($myUpvoted->json('data.0.is_mine'));
        $this->assertTrue($myUpvoted->json('data.0.my_upvoted'));
        $this->assertNestedRequestTaxonomy($myUpvoted->json('data.0'), $department, $semester, $subject);

        foreach ([$list, $show, $my, $myUpvoted] as $response) {
            $this->assertSafeRequestPayload($response);
        }
    }

    public function test_inactive_subject_still_appears_on_existing_request(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester, false);
        $requester = $this->createNoteUser();
        $viewer = $this->createNoteUser();
        $noteRequest = $this->createRequestRecord($requester, $subject, [
            'topic' => 'NREQ inactive subject request',
        ]);

        $show = $this->actAsNoteUser($viewer)
            ->getJson('/api/requests/'.(string) $noteRequest->_id)
            ->assertOk();
        $this->assertNestedRequestTaxonomy($show->json('data'), $department, $semester, $subject);

        $list = $this->actAsNoteUser($viewer)->getJson('/api/requests')->assertOk();
        $row = collect($list->json('data'))->firstWhere('id', (string) $noteRequest->_id);
        $this->assertNotNull($row);
        $this->assertNestedRequestTaxonomy($row, $department, $semester, $subject);
    }

    public function test_request_payload_contains_only_safe_fields(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $requester = $this->createNoteUser();
        $viewer = $this->createNoteUser();
        $noteRequest = $this->createRequestRecord($requester, $subject, [
            'topic' => 'NREQ exact safe fields',
        ]);

        $response = $this->actAsNoteUser($viewer)
            ->getJson('/api/requests/'.(string) $noteRequest->_id)
            ->assertOk();

        $keys = array_keys($response->json('data'));
        sort($keys);

        $this->assertSame([
            'created_at',
            'department',
            'description',
            'fulfilled_at',
            'id',
            'is_mine',
            'my_upvoted',
            'requester',
            'semester',
            'status',
            'subject',
            'topic',
            'upvote_count',
        ], $keys);
        $this->assertSafeRequestPayload($response);
    }

    public function test_admin_remove_requires_super_admin(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $requester = $this->createNoteUser();
        $noteRequest = $this->createRequestRecord($requester, $subject);
        $url = '/api/admin/requests/'.(string) $noteRequest->_id;
        $reason = ['reason' => 'Spam or duplicate request'];

        $this->deleteJson($url, $reason)
            ->assertStatus(401);

        $student = $this->createNoteUser();
        $moderator = $this->createNoteUser('moderator');

        $this->actAsNoteUser($student)
            ->deleteJson($url, $reason)
            ->assertStatus(403);

        $this->actAsNoteUser($moderator)
            ->deleteJson($url, $reason)
            ->assertStatus(403);

        $admin = $this->createNoteUser('super_admin');

        $response = $this->actAsNoteUser($admin)
            ->deleteJson($url, $reason)
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'removed')
            ->assertJsonPath('data.removal_reason', $reason['reason']);

        $this->assertArrayNotHasKey('removed_by', $response->json('data'));

        $stored = NoteRequest::find($noteRequest->_id);
        $this->assertSame('removed', $stored->status);
        $this->assertSame((string) $admin->id, (string) $stored->removed_by);
        $this->assertSame($reason['reason'], $stored->removal_reason);
    }

    public function test_create_request_derives_department_and_semester_ignores_mass_assignment_and_rejects_invalid_subjects(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $otherDepartment = $this->createNoteDepartment();
        $otherSemester = $this->createNoteSemester($otherDepartment);
        $user = $this->createNoteUser();
        $other = $this->createNoteUser();

        $payload = [
            'topic' => 'Need NTEST Advanced Calculus notes',
            'description' => 'Looking for detailed notes covering unit 1 to unit 3 with solved examples.',
            'subject_id' => (string) $subject->id,
            'department_id' => (string) $otherDepartment->id,
            'semester_id' => (string) $otherSemester->id,
            'status' => 'fulfilled',
            'requester_id' => (string) $other->id,
            'upvote_count' => 99,
            'topic_normalized' => 'hacked',
        ];

        $this->actAsNoteUser($user)
            ->post('/api/requests', $payload, ['Accept' => 'application/json'])
            ->assertStatus(201)
            ->assertJsonPath('data.topic', 'Need NTEST Advanced Calculus notes');

        $noteRequest = NoteRequest::first();
        $this->assertSame((string) $department->id, (string) $noteRequest->department_id);
        $this->assertSame((string) $semester->id, (string) $noteRequest->semester_id);
        $this->assertSame((string) $subject->id, (string) $noteRequest->subject_id);
        $this->assertSame((string) $user->id, (string) $noteRequest->requester_id);
        $this->assertSame('open', $noteRequest->status);
        $this->assertSame(0, (int) $noteRequest->upvote_count);
        $this->assertSame('need ntest advanced calculus notes', $noteRequest->topic_normalized);

        $inactive = $this->createNoteSubject($department, $semester, false);
        $this->actAsNoteUser($user)
            ->post('/api/requests', [
                'topic' => 'Need inactive notes',
                'description' => 'Looking for notes for inactive subject topic details.',
                'subject_id' => (string) $inactive->id,
            ], ['Accept' => 'application/json'])
            ->assertStatus(422);

        $pending = $this->createNoteSubject($department, $semester, true);
        $pending->suggestion_status = 'pending';
        $pending->save();
        $this->actAsNoteUser($user)
            ->post('/api/requests', [
                'topic' => 'Need pending notes',
                'description' => 'Looking for notes for pending suggestion subject.',
                'subject_id' => (string) $pending->id,
            ], ['Accept' => 'application/json'])
            ->assertStatus(422);
    }

    public function test_create_request_validates_topic_and_description(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $user = $this->createNoteUser();

        $validTopic = 'Need NTEST validated notes';
        $validDescription = 'Looking for detailed notes with solved examples.';

        $cases = [
            ['topic' => 'ab', 'description' => $validDescription],
            ['topic' => str_repeat('a', 201), 'description' => $validDescription],
            ['topic' => '   ', 'description' => $validDescription],
            ['topic' => "Need NTEST control\x01 topic", 'description' => $validDescription],
            ['topic' => $validTopic, 'description' => str_repeat('b', 501)],
            ['topic' => $validTopic, 'description' => "Description with \x01 control char"],
        ];

        foreach ($cases as $case) {
            $this->actAsNoteUser($user)
                ->post('/api/requests', [
                    'topic' => $case['topic'],
                    'description' => $case['description'],
                    'subject_id' => (string) $subject->id,
                ], ['Accept' => 'application/json'])
                ->assertStatus(422);
        }

        $this->assertSame(0, NoteRequest::count());
    }

    public function test_create_request_enforces_daily_limit_with_default_of_five(): void
    {
        $this->assertSame(5, (int) config('services.requests_per_day'));

        config()->set('services.requests_per_day', 2);

        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $user = $this->createNoteUser();
        $this->clearStoreLimit($user);

        for ($i = 0; $i < 2; $i++) {
            $this->actAsNoteUser($user)
                ->post('/api/requests', [
                    'topic' => 'Need limited notes '.$i,
                    'description' => 'Description for limited request number '.$i.' with enough length.',
                    'subject_id' => (string) $subject->id,
                ], ['Accept' => 'application/json'])
                ->assertStatus(201);
        }

        for ($i = 2; $i < 6; $i++) {
            $this->actAsNoteUser($user)
                ->post('/api/requests', [
                    'topic' => 'Need limited notes '.$i,
                    'description' => 'Description for limited request number '.$i.' with enough length.',
                    'subject_id' => (string) $subject->id,
                ], ['Accept' => 'application/json'])
                ->assertStatus(429);
        }

        $this->assertSame(2, NoteRequest::count());
    }

    public function test_duplicate_open_same_normalized_topic_same_subject_returns_409_with_existing_id(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $subject2 = $this->createNoteSubject($department, $semester);
        $user = $this->createNoteUser();

        $first = $this->actAsNoteUser($user)
            ->post('/api/requests', [
                'topic' => 'Need   Calculus   Notes',
                'description' => 'Looking for calculus notes with solved problems.',
                'subject_id' => (string) $subject->id,
            ], ['Accept' => 'application/json'])
            ->assertStatus(201);

        $firstId = $first->json('data.id');

        $this->actAsNoteUser($user)
            ->post('/api/requests', [
                'topic' => 'need calculus notes',
                'description' => 'Another request for same topic.',
                'subject_id' => (string) $subject->id,
            ], ['Accept' => 'application/json'])
            ->assertStatus(409)
            ->assertJsonPath('existing_id', $firstId)
            ->assertJsonPath('topic', 'need calculus notes');

        $this->actAsNoteUser($user)
            ->post('/api/requests', [
                'topic' => 'Need Calculus Notes',
                'description' => 'Different subject same topic should be allowed.',
                'subject_id' => (string) $subject2->id,
            ], ['Accept' => 'application/json'])
            ->assertStatus(201);

        $noteRequest = NoteRequest::find($firstId);
        $noteRequest->status = 'fulfilled';
        $noteRequest->save();

        $this->actAsNoteUser($user)
            ->post('/api/requests', [
                'topic' => 'need calculus notes',
                'description' => 'After fulfilled allowed again.',
                'subject_id' => (string) $subject->id,
            ], ['Accept' => 'application/json'])
            ->assertStatus(201);
    }

    public function test_list_filters_and_sorting_work_for_students(): void
    {
        $departmentA = $this->createNoteDepartment();
        $semesterA = $this->createNoteSemester($departmentA, 1);
        $subjectA = $this->createNoteSubject($departmentA, $semesterA);
        $departmentB = $this->createNoteDepartment();
        $semesterB = $this->createNoteSemester($departmentB, 2);
        $subjectB = $this->createNoteSubject($departmentB, $semesterB);
        $viewer = $this->createNoteUser();
        $requester = $this->createNoteUser();
        $otherRequester = $this->createNoteUser();

        $older = $this->createRequestRecord($requester, $subjectA, [
            'topic' => 'NREQ list alpha older',
            'upvote_count' => 3,
            'created_at' => Carbon::parse('2026-11-01 10:00:00'),
        ]);
        $newer = $this->createRequestRecord($requester, $subjectA, [
            'topic' => 'NREQ list alpha newer',
            'upvote_count' => 1,
            'created_at' => Carbon::parse('2026-11-02 10:00:00'),
        ]);
        $otherSubject = $this->createRequestRecord($otherRequester, $subjectB, [
            'topic' => 'NREQ list beta',
            'upvote_count' => 5,
            'created_at' => Carbon::parse('2026-11-03 10:00:00'),
        ]);
        $fulfilled = $this->createRequestRecord($requester, $subjectA, [
            'topic' => 'NREQ list fulfilled',
            'status' => 'fulfilled',
            'created_at' => Carbon::parse('2026-11-04 10:00:00'),
        ]);
        $removed = $this->createRequestRecord($requester, $subjectA, [
            'topic' => 'NREQ list removed',
            'status' => 'removed',
            'created_at' => Carbon::parse('2026-11-05 10:00:00'),
        ]);
        $mine = $this->createRequestRecord($viewer, $subjectA, [
            'topic' => 'NREQ list mine',
            'created_at' => Carbon::parse('2026-11-06 10:00:00'),
        ]);

        $departmentIds = $this->responseIds($this->actAsNoteUser($viewer)
            ->getJson('/api/requests?department_id='.(string) $departmentA->id)
            ->assertOk());
        $this->assertContains((string) $older->_id, $departmentIds);
        $this->assertContains((string) $newer->_id, $departmentIds);
        $this->assertNotContains((string) $otherSubject->_id, $departmentIds);
        $this->assertNotContains((string) $removed->_id, $departmentIds);

        $semesterIds = $this->responseIds($this->actAsNoteUser($viewer)
            ->getJson('/api/requests?semester_id='.(string) $semesterA->id)
            ->assertOk());
        $this->assertContains((string) $older->_id, $semesterIds);
        $this->assertNotContains((string) $otherSubject->_id, $semesterIds);

        $subjectIds = $this->responseIds($this->actAsNoteUser($viewer)
            ->getJson('/api/requests?subject_id='.(string) $subjectA->id)
            ->assertOk());
        $this->assertContains((string) $older->_id, $subjectIds);
        $this->assertNotContains((string) $otherSubject->_id, $subjectIds);

        $fulfilledIds = $this->responseIds($this->actAsNoteUser($viewer)
            ->getJson('/api/requests?status=fulfilled')
            ->assertOk());
        $this->assertContains((string) $fulfilled->_id, $fulfilledIds);
        $this->assertNotContains((string) $older->_id, $fulfilledIds);
        $this->assertNotContains((string) $removed->_id, $fulfilledIds);

        $myIds = $this->responseIds($this->actAsNoteUser($viewer)
            ->getJson('/api/requests/my')
            ->assertOk());
        $this->assertContains((string) $mine->_id, $myIds);
        $this->assertNotContains((string) $older->_id, $myIds);

        $upvoteIds = $this->responseIds($this->actAsNoteUser($viewer)
            ->getJson('/api/requests?sort=upvotes')
            ->assertOk());
        $this->assertSame((string) $otherSubject->_id, $upvoteIds[0]);

        $newestIds = $this->responseIds($this->actAsNoteUser($viewer)
            ->getJson('/api/requests?sort=newest')
            ->assertOk());
        $this->assertSame((string) $mine->_id, $newestIds[0]);
    }

    public function test_list_rejects_operator_injection_and_array_parameters(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $viewer = $this->createNoteUser();

        $urls = [
            '/api/requests?status[$ne]=x',
            '/api/requests?department_id[$ne]=x',
            '/api/requests?semester_id[$ne]=x',
            '/api/requests?subject_id[$ne]=x',
            '/api/requests?sort[$ne]=x',
            '/api/requests?status[]=open',
            '/api/requests?department_id[]='.(string) $subject->id,
            '/api/requests?department_id=not-an-object-id',
        ];

        foreach ($urls as $url) {
            $this->actAsNoteUser($viewer)
                ->getJson($url)
                ->assertStatus(422);
        }
    }

    public function test_list_pagination_defaults_to_twenty(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $requester = $this->createNoteUser();
        $viewer = $this->createNoteUser();

        for ($i = 0; $i < 25; $i++) {
            $this->createRequestRecord($requester, $subject, [
                'topic' => 'NREQ paginated request '.$i,
                'created_at' => Carbon::parse('2026-11-10 10:00:00')->addMinutes($i),
            ]);
        }

        $firstPage = $this->actAsNoteUser($viewer)
            ->getJson('/api/requests')
            ->assertOk();

        $this->assertCount(20, $firstPage->json('data'));
        $this->assertSame(20, $firstPage->json('meta.per_page'));
        $this->assertSame(25, $firstPage->json('meta.total'));
        $this->assertSame(1, $firstPage->json('meta.current_page'));
        $this->assertSame(2, $firstPage->json('meta.last_page'));

        $secondPage = $this->actAsNoteUser($viewer)
            ->getJson('/api/requests?page=2')
            ->assertOk();

        $this->assertCount(5, $secondPage->json('data'));
        $this->assertSame(2, $secondPage->json('meta.current_page'));
    }

    public function test_list_hides_removed_requests_from_students_and_reports_my_upvoted(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $requester = $this->createNoteUser();
        $viewer = $this->createNoteUser();

        $open = $this->createRequestRecord($requester, $subject, [
            'topic' => 'NREQ visible open',
        ]);
        $removed = $this->createRequestRecord($requester, $subject, [
            'topic' => 'NREQ hidden removed',
            'status' => 'removed',
        ]);
        $removedByViewer = $this->createRequestRecord($viewer, $subject, [
            'topic' => 'NREQ hidden removed mine',
            'status' => 'removed',
        ]);
        $upvoted = $this->createRequestRecord($requester, $subject, [
            'topic' => 'NREQ visible upvoted',
        ]);

        $this->actAsNoteUser($viewer)
            ->putJson('/api/requests/'.(string) $upvoted->_id.'/upvote')
            ->assertOk();

        $response = $this->actAsNoteUser($viewer)
            ->getJson('/api/requests')
            ->assertOk();

        $ids = $this->responseIds($response);
        $this->assertContains((string) $open->_id, $ids);
        $this->assertContains((string) $upvoted->_id, $ids);
        $this->assertNotContains((string) $removed->_id, $ids);

        $rows = collect($response->json('data'));
        $this->assertTrue($rows->firstWhere('id', (string) $upvoted->_id)['my_upvoted']);
        $this->assertFalse($rows->firstWhere('id', (string) $open->_id)['my_upvoted']);

        $this->actAsNoteUser($viewer)
            ->getJson('/api/requests?status=removed')
            ->assertOk()
            ->assertJsonPath('meta.total', 0);

        $myIds = $this->responseIds($this->actAsNoteUser($viewer)
            ->getJson('/api/requests/my')
            ->assertOk());
        $this->assertNotContains((string) $removedByViewer->_id, $myIds);

        $myUpvoted = $this->actAsNoteUser($viewer)
            ->getJson('/api/requests/my-upvoted')
            ->assertOk()
            ->assertJsonPath('data.0.my_upvoted', true);

        $this->assertSame([(string) $upvoted->_id], $this->responseIds($myUpvoted));
    }

    public function test_list_query_count_stays_constant_as_rows_grow(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $requester = $this->createNoteUser();
        $viewer = $this->createNoteUser();

        for ($i = 0; $i < 5; $i++) {
            $this->createRequestRecord($requester, $subject, [
                'topic' => 'NREQ query count small '.$i,
            ]);
        }

        $smallCount = $this->queryCountFor(function () use ($viewer): void {
            $this->actAsNoteUser($viewer)
                ->getJson('/api/requests')
                ->assertOk();
        });

        for ($i = 5; $i < 50; $i++) {
            $this->createRequestRecord($requester, $subject, [
                'topic' => 'NREQ query count large '.$i,
            ]);
        }

        $largeCount = $this->queryCountFor(function () use ($viewer): void {
            $this->actAsNoteUser($viewer)
                ->getJson('/api/requests')
                ->assertOk();
        });

        $this->assertGreaterThan(0, $smallCount);
        $this->assertSame($smallCount, $largeCount);
    }

    public function test_upvote_is_idempotent_and_keeps_count_and_documents_consistent(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $requester = $this->createNoteUser();
        $voter = $this->createNoteUser();
        $noteRequest = $this->createRequestRecord($requester, $subject);
        $url = '/api/requests/'.(string) $noteRequest->_id.'/upvote';

        $this->actAsNoteUser($voter)
            ->putJson($url)
            ->assertOk()
            ->assertJsonPath('data.upvote_count', 1)
            ->assertJsonPath('data.my_upvoted', true);

        $this->actAsNoteUser($voter)
            ->putJson($url)
            ->assertOk()
            ->assertJsonPath('data.upvote_count', 1)
            ->assertJsonPath('data.my_upvoted', true);

        $this->assertSame(1, (int) NoteRequest::find($noteRequest->_id)->upvote_count);
        $this->assertSame(1, RequestUpvote::where('request_id', new ObjectId((string) $noteRequest->_id))
            ->where('user_id', new ObjectId((string) $voter->id))
            ->count());
    }

    public function test_remove_upvote_decrements_and_rejects_missing_upvote(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $requester = $this->createNoteUser();
        $voter = $this->createNoteUser();
        $noteRequest = $this->createRequestRecord($requester, $subject);
        $url = '/api/requests/'.(string) $noteRequest->_id.'/upvote';

        $this->actAsNoteUser($voter)
            ->putJson($url)
            ->assertOk()
            ->assertJsonPath('data.upvote_count', 1);

        $this->actAsNoteUser($voter)
            ->deleteJson($url)
            ->assertOk()
            ->assertJsonPath('data.upvote_count', 0)
            ->assertJsonPath('data.my_upvoted', false);

        $this->assertSame(0, (int) NoteRequest::find($noteRequest->_id)->upvote_count);
        $this->assertSame(0, RequestUpvote::count());

        $this->actAsNoteUser($voter)
            ->deleteJson($url)
            ->assertStatus(404);

        RequestUpvote::create([
            'request_id' => new ObjectId((string) $noteRequest->_id),
            'user_id' => new ObjectId((string) $voter->id),
        ]);
        $noteRequest->upvote_count = 0;
        $noteRequest->save();

        $this->actAsNoteUser($voter)
            ->deleteJson($url)
            ->assertOk()
            ->assertJsonPath('data.upvote_count', 0);

        $this->assertSame(0, (int) NoteRequest::find($noteRequest->_id)->upvote_count);
        $this->assertSame(0, RequestUpvote::count());
    }

    public function test_upvote_rejects_own_and_non_open_requests(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $requester = $this->createNoteUser();
        $voter = $this->createNoteUser();
        $own = $this->createRequestRecord($requester, $subject, [
            'topic' => 'NREQ own request',
        ]);

        $this->actAsNoteUser($requester)
            ->putJson('/api/requests/'.(string) $own->_id.'/upvote')
            ->assertStatus(403);

        foreach (['fulfilled', 'closed', 'removed'] as $status) {
            $closed = $this->createRequestRecord($requester, $subject, [
                'topic' => 'NREQ '.$status.' request',
                'status' => $status,
            ]);

            $this->actAsNoteUser($voter)
                ->putJson('/api/requests/'.(string) $closed->_id.'/upvote')
                ->assertStatus(403);

            $this->assertSame(0, (int) NoteRequest::find($closed->_id)->upvote_count);
        }

        $this->assertSame(0, RequestUpvote::count());
    }

    public function test_fulfill_sets_fields_notifies_once_and_awards_points_once(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $requester = $this->createNoteUser();
        $fulfiller = $this->createNoteUser();
        $secondFulfiller = $this->createNoteUser();
        $createdAt = Carbon::parse('2026-11-20 10:00:00');
        $noteRequest = $this->createRequestRecord($requester, $subject, [
            'topic' => 'NREQ fulfill success',
            'created_at' => $createdAt,
        ]);
        $note = $this->createNoteRecord($fulfiller, $subject, [
            'title' => 'NREQ fulfilling note',
            'created_at' => $createdAt->copy()->addMinute(),
        ]);
        $secondNote = $this->createNoteRecord($secondFulfiller, $subject, [
            'title' => 'NREQ second fulfilling note',
            'created_at' => $createdAt->copy()->addMinutes(2),
        ]);
        $requesterPointsBefore = (int) User::find($requester->id)->points_total;
        $fulfillerPointsBefore = (int) User::find($fulfiller->id)->points_total;
        $url = '/api/requests/'.(string) $noteRequest->_id.'/fulfill';

        $response = $this->actAsNoteUser($fulfiller)
            ->postJson($url, ['note_id' => (string) $note->id])
            ->assertOk()
            ->assertJsonPath('data.status', 'fulfilled')
            ->assertJsonPath('data.fulfilled_note.id', (string) $note->id)
            ->assertJsonPath('data.fulfilled_note.title', 'NREQ fulfilling note');

        $this->assertArrayNotHasKey('fulfilled_note_id', $response->json('data'));
        $this->assertArrayNotHasKey('fulfilled_by', $response->json('data'));
        $this->assertNotNull($response->json('data.fulfilled_at'));

        $stored = NoteRequest::find($noteRequest->_id);
        $this->assertSame('fulfilled', $stored->status);
        $this->assertSame((string) $note->id, (string) $stored->fulfilled_note_id);
        $this->assertSame((string) $fulfiller->id, (string) $stored->fulfilled_by);
        $this->assertNotNull($stored->fulfilled_at);

        $notifications = Notification::where('type', 'request_fulfilled')->get();
        $this->assertCount(1, $notifications);
        $this->assertSame(1, Notification::count());
        $this->assertSame((string) $requester->id, (string) $notifications->first()->user_id);
        $this->assertSame((string) $noteRequest->_id, $notifications->first()->data['request_id']);
        $this->assertSame((string) $note->id, $notifications->first()->data['note_id']);

        $this->actAsNoteUser($fulfiller)
            ->postJson($url, ['note_id' => (string) $note->id])
            ->assertStatus(409);

        $this->actAsNoteUser($secondFulfiller)
            ->postJson($url, ['note_id' => (string) $secondNote->id])
            ->assertStatus(409);

        $this->assertCount(1, Notification::where('type', 'request_fulfilled')->get());
        $this->assertSame($requesterPointsBefore, (int) User::find($requester->id)->points_total);
        $this->assertSame($fulfillerPointsBefore + 15, (int) User::find($fulfiller->id)->points_total);
    }

    public function test_fulfill_rejects_invalid_ownership_subject_status_and_timing(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $otherSubject = $this->createNoteSubject($department, $semester);
        $requester = $this->createNoteUser();
        $fulfiller = $this->createNoteUser();
        $otherUploader = $this->createNoteUser();
        $createdAt = Carbon::parse('2026-11-20 10:00:00');

        $cases = [
            'own request' => $requester,
            'someone else note' => $fulfiller,
            'another subject note' => $fulfiller,
            'hidden note' => $fulfiller,
            'removed note' => $fulfiller,
            'deleted note' => $fulfiller,
            'older note' => $fulfiller,
            'same time note' => $fulfiller,
        ];

        foreach ($cases as $label => $actor) {
            $noteRequest = $this->createRequestRecord($requester, $subject, [
                'topic' => 'NREQ fulfill '.$label,
                'created_at' => $createdAt,
            ]);
            $uploader = $label === 'someone else note' ? $otherUploader : $actor;
            $noteSubject = $label === 'another subject note' ? $otherSubject : $subject;
            $noteStatus = in_array($label, ['hidden note', 'removed note', 'deleted note'], true)
                ? str_replace(' note', '', $label)
                : 'published';
            $noteCreatedAt = $label === 'older note'
                ? $createdAt->copy()->subMinute()
                : ($label === 'same time note' ? $createdAt->copy() : $createdAt->copy()->addMinute());
            $note = $this->createNoteRecord($uploader, $noteSubject, [
                'title' => 'NREQ note '.$label,
                'status' => $noteStatus,
                'created_at' => $noteCreatedAt,
            ]);

            $this->actAsNoteUser($actor)
                ->postJson('/api/requests/'.(string) $noteRequest->_id.'/fulfill', ['note_id' => (string) $note->id])
                ->assertStatus(403);

            $this->assertSame('open', NoteRequest::find($noteRequest->_id)->status);
        }

        $noteRequest = $this->createRequestRecord($requester, $subject, [
            'topic' => 'NREQ fulfill missing note',
            'created_at' => $createdAt,
        ]);

        foreach ([str_repeat('a', 24), 'malformed-note-id'] as $noteId) {
            $this->actAsNoteUser($fulfiller)
                ->postJson('/api/requests/'.(string) $noteRequest->_id.'/fulfill', ['note_id' => $noteId])
                ->assertStatus(404);
        }

        $this->assertSame(0, Notification::count());
    }

    public function test_close_requires_requester_and_open_status(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $requester = $this->createNoteUser();
        $other = $this->createNoteUser();
        $noteRequest = $this->createRequestRecord($requester, $subject, [
            'topic' => 'NREQ close success',
        ]);
        $otherRequest = $this->createRequestRecord($requester, $subject, [
            'topic' => 'NREQ close forbidden',
        ]);
        $fulfilled = $this->createRequestRecord($requester, $subject, [
            'topic' => 'NREQ close fulfilled',
            'status' => 'fulfilled',
        ]);

        $response = $this->actAsNoteUser($requester)
            ->postJson('/api/requests/'.(string) $noteRequest->_id.'/close')
            ->assertOk()
            ->assertJsonPath('data.status', 'closed');

        $this->assertArrayNotHasKey('closed_at', $response->json('data'));
        $this->assertSame('closed', NoteRequest::find($noteRequest->_id)->status);

        $this->actAsNoteUser($other)
            ->postJson('/api/requests/'.(string) $otherRequest->_id.'/close')
            ->assertStatus(403);

        $this->actAsNoteUser($requester)
            ->postJson('/api/requests/'.(string) $fulfilled->_id.'/close')
            ->assertStatus(409);

        $this->assertSame('open', NoteRequest::find($otherRequest->_id)->status);
        $this->assertSame('fulfilled', NoteRequest::find($fulfilled->_id)->status);
    }

    public function test_admin_remove_validates_reason_conflicts_audits_and_hides_from_students(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $requester = $this->createNoteUser();
        $student = $this->createNoteUser();
        $admin = $this->createNoteUser('super_admin');
        $noteRequest = $this->createRequestRecord($requester, $subject, [
            'topic' => 'NREQ admin removal',
        ]);
        $url = '/api/admin/requests/'.(string) $noteRequest->_id;

        RequestUpvote::create([
            'request_id' => new ObjectId((string) $noteRequest->_id),
            'user_id' => new ObjectId((string) $student->id),
        ]);

        foreach ([[], ['reason' => 'bad'], ['reason' => str_repeat('r', 301)]] as $payload) {
            $this->actAsNoteUser($admin)
                ->deleteJson($url, $payload)
                ->assertStatus(422);
        }

        $reason = 'Off topic and spammy request';
        $response = $this->actAsNoteUser($admin)
            ->deleteJson($url, ['reason' => $reason])
            ->assertOk()
            ->assertJsonPath('data.status', 'removed')
            ->assertJsonPath('data.removal_reason', $reason);

        $this->assertArrayNotHasKey('removed_by', $response->json('data'));

        $stored = NoteRequest::find($noteRequest->_id);
        $this->assertSame('removed', $stored->status);
        $this->assertSame((string) $admin->id, (string) $stored->removed_by);
        $this->assertSame($reason, $stored->removal_reason);

        $audit = AuditLog::where('action', 'request_removed')->first();
        $this->assertNotNull($audit);
        $this->assertSame('request', $audit->target_type);
        $this->assertSame((string) $noteRequest->_id, (string) $audit->target_id);
        $this->assertArrayNotHasKey('removal_reason', (array) ($audit->before ?? []));
        $this->assertArrayNotHasKey('removal_reason', (array) ($audit->after ?? []));
        $this->assertStringNotContainsString('removal_reason', (string) json_encode([$audit->before, $audit->after]));
        $this->assertStringNotContainsString('@example.com', (string) json_encode($audit->toArray()));

        $this->assertSame(1, Notification::where('type', 'request_removed')->count());
        $this->assertSame((string) $requester->id, (string) Notification::where('type', 'request_removed')->first()->user_id);

        $this->actAsNoteUser($admin)
            ->deleteJson($url, ['reason' => $reason])
            ->assertStatus(409);

        $this->assertSame(1, AuditLog::where('action', 'request_removed')->count());
        $this->assertSame(1, Notification::where('type', 'request_removed')->count());

        $this->actAsNoteUser($student)
            ->getJson('/api/requests/'.(string) $noteRequest->_id)
            ->assertStatus(404);

        $listIds = $this->responseIds($this->actAsNoteUser($student)->getJson('/api/requests')->assertOk());
        $myIds = $this->responseIds($this->actAsNoteUser($requester)->getJson('/api/requests/my')->assertOk());
        $myUpvotedIds = $this->responseIds($this->actAsNoteUser($student)->getJson('/api/requests/my-upvoted')->assertOk());
        $this->assertNotContains((string) $noteRequest->_id, $listIds);
        $this->assertNotContains((string) $noteRequest->_id, $myIds);
        $this->assertNotContains((string) $noteRequest->_id, $myUpvotedIds);

        $this->actAsNoteUser($admin)
            ->getJson('/api/requests/'.(string) $noteRequest->_id)
            ->assertOk()
            ->assertJsonPath('data.status', 'removed')
            ->assertJsonPath('data.removal_reason', $reason);

        $adminListIds = $this->responseIds($this->actAsNoteUser($admin)
            ->getJson('/api/requests?status=removed')
            ->assertOk());
        $this->assertContains((string) $noteRequest->_id, $adminListIds);
    }

    public function test_fulfilled_note_is_visible_only_while_note_is_published(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $requester = $this->createNoteUser();
        $fulfiller = $this->createNoteUser();
        $createdAt = Carbon::parse('2026-11-20 10:00:00');
        $noteRequest = $this->createRequestRecord($requester, $subject, [
            'topic' => 'NREQ fulfilled note visibility',
            'created_at' => $createdAt,
        ]);
        $note = $this->createNoteRecord($fulfiller, $subject, [
            'title' => 'NREQ visible fulfilled note',
            'created_at' => $createdAt->copy()->addMinute(),
        ]);

        $this->actAsNoteUser($fulfiller)
            ->postJson('/api/requests/'.(string) $noteRequest->_id.'/fulfill', ['note_id' => (string) $note->id])
            ->assertOk();

        $url = '/api/requests/'.(string) $noteRequest->_id;

        $this->actAsNoteUser($requester)
            ->getJson($url)
            ->assertOk()
            ->assertJsonPath('data.fulfilled_note.id', (string) $note->id)
            ->assertJsonPath('data.fulfilled_note.title', 'NREQ visible fulfilled note');

        foreach (['hidden', 'removed', 'deleted'] as $status) {
            $note->status = $status;
            $note->save();

            $response = $this->actAsNoteUser($requester)
                ->getJson($url)
                ->assertOk()
                ->assertJsonPath('data.status', 'fulfilled');

            $this->assertArrayNotHasKey('fulfilled_note', $response->json('data'));
        }

        $note->status = 'published';
        $note->save();

        $this->actAsNoteUser($requester)
            ->getJson($url)
            ->assertOk()
            ->assertJsonPath('data.fulfilled_note.id', (string) $note->id);
    }

    public function test_privacy_safety_and_plain_text_html_are_enforced_across_endpoints(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $requester = $this->createNoteUser();
        $viewer = $this->createNoteUser();
        $uploader = $this->createNoteUser();
        $admin = $this->createNoteUser('super_admin');
        $createdAt = Carbon::parse('2026-11-21 10:00:00');
        $topic = "<script>alert('x')</script> NREQ privacy";
        $description = '<b>NREQ</b> description with <script>bad()</script>';
        $open = $this->createRequestRecord($requester, $subject, [
            'topic' => $topic,
            'description' => $description,
        ]);
        $removed = $this->createRequestRecord($requester, $subject, [
            'topic' => 'NREQ privacy removed',
            'status' => 'removed',
            'removal_reason' => 'Private removal reason',
        ]);
        $toFulfill = $this->createRequestRecord($requester, $subject, [
            'topic' => 'NREQ privacy fulfill',
            'created_at' => $createdAt,
        ]);
        $note = $this->createNoteRecord($uploader, $subject, [
            'title' => 'NREQ privacy note',
            'created_at' => $createdAt->copy()->addMinute(),
        ]);

        $list = $this->actAsNoteUser($viewer)->getJson('/api/requests')->assertOk();
        $show = $this->actAsNoteUser($viewer)->getJson('/api/requests/'.(string) $open->_id)->assertOk();
        $fulfill = $this->actAsNoteUser($uploader)
            ->postJson('/api/requests/'.(string) $toFulfill->_id.'/fulfill', ['note_id' => (string) $note->id])
            ->assertOk();
        $upvote = $this->actAsNoteUser($viewer)
            ->putJson('/api/requests/'.(string) $open->_id.'/upvote')
            ->assertOk();
        $create = $this->actAsNoteUser($viewer)
            ->post('/api/requests', [
                'topic' => '<i>create</i> NREQ privacy',
                'description' => '<em>description</em> with enough length for validation.',
                'subject_id' => (string) $subject->id,
            ], ['Accept' => 'application/json'])
            ->assertStatus(201);
        $my = $this->actAsNoteUser($requester)->getJson('/api/requests/my')->assertOk();
        $myUpvoted = $this->actAsNoteUser($viewer)->getJson('/api/requests/my-upvoted')->assertOk();

        foreach ([$list, $show, $fulfill, $upvote, $create, $my, $myUpvoted] as $response) {
            $this->assertSafeRequestPayload($response);
        }

        $this->assertSame($topic, $show->json('data.topic'));
        $this->assertSame($description, $show->json('data.description'));
        $this->assertSame($topic, NoteRequest::find($open->_id)->topic);
        $this->assertSame($description, NoteRequest::find($open->_id)->description);
        $this->assertSame('<i>create</i> NREQ privacy', $create->json('data.topic'));

        $this->actAsNoteUser($viewer)
            ->getJson('/api/requests/'.(string) $removed->_id)
            ->assertStatus(404);

        $admin = $this->actAsNoteUser($admin)
            ->getJson('/api/requests/'.(string) $removed->_id)
            ->assertOk();
        $this->assertStringNotContainsString('@example.com', $admin->getContent());
        $this->assertStringNotContainsString('topic_normalized', $admin->getContent());
        $this->assertSame('Private removal reason', $admin->json('data.removal_reason'));
    }

    public function test_guests_are_unauthorized_and_suspended_users_are_forbidden_on_every_endpoint(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $requester = $this->createNoteUser();
        $fulfiller = $this->createNoteUser();
        $suspended = $this->createNoteUser('student', 'suspended');
        $createdAt = Carbon::parse('2026-11-20 10:00:00');
        $noteRequest = $this->createRequestRecord($requester, $subject, [
            'created_at' => $createdAt,
        ]);
        $note = $this->createNoteRecord($fulfiller, $subject, [
            'created_at' => $createdAt->copy()->addMinute(),
        ]);
        $id = (string) $noteRequest->_id;

        $endpoints = [
            ['GET', '/api/requests', []],
            ['GET', '/api/requests/my', []],
            ['GET', '/api/requests/my-upvoted', []],
            ['GET', '/api/requests/'.$id, []],
            ['POST', '/api/requests', [
                'topic' => 'NREQ guest request',
                'description' => 'Description long enough for validation.',
                'subject_id' => (string) $subject->id,
            ]],
            ['PUT', '/api/requests/'.$id.'/upvote', []],
            ['DELETE', '/api/requests/'.$id.'/upvote', []],
            ['POST', '/api/requests/'.$id.'/fulfill', ['note_id' => (string) $note->id]],
            ['POST', '/api/requests/'.$id.'/close', []],
            ['DELETE', '/api/admin/requests/'.$id, ['reason' => 'Valid removal reason']],
        ];

        foreach ($endpoints as [$method, $url, $data]) {
            $this->json($method, $url, $data, ['Accept' => 'application/json'])
                ->assertStatus(401);
        }

        foreach ($endpoints as [$method, $url, $data]) {
            $this->actAsNoteUser($suspended)
                ->json($method, $url, $data, ['Accept' => 'application/json'])
                ->assertStatus(403);
        }
    }

    public function test_malformed_ids_return_404_on_every_id_endpoint(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $requester = $this->createNoteUser();
        $fulfiller = $this->createNoteUser();
        $admin = $this->createNoteUser('super_admin');
        $note = $this->createNoteRecord($fulfiller, $subject);
        $badId = 'not-an-object-id';

        $endpoints = [
            ['GET', '/api/requests/'.$badId, [], $requester],
            ['PUT', '/api/requests/'.$badId.'/upvote', [], $fulfiller],
            ['DELETE', '/api/requests/'.$badId.'/upvote', [], $fulfiller],
            ['POST', '/api/requests/'.$badId.'/fulfill', ['note_id' => (string) $note->id], $fulfiller],
            ['POST', '/api/requests/'.$badId.'/close', [], $requester],
        ];

        foreach ($endpoints as [$method, $url, $data, $actor]) {
            $this->actAsNoteUser($actor)
                ->json($method, $url, $data, ['Accept' => 'application/json'])
                ->assertStatus(404);
        }

        $this->actAsNoteUser($admin)
            ->json('DELETE', '/api/admin/requests/'.$badId, ['reason' => 'Valid removal reason'], ['Accept' => 'application/json'])
            ->assertStatus(404);
    }

    public function test_my_lists_are_scoped_paginated_and_safe(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $requester = $this->createNoteUser();
        $viewer = $this->createNoteUser();
        $other = $this->createNoteUser();

        for ($i = 0; $i < 25; $i++) {
            $this->createRequestRecord($requester, $subject, [
                'topic' => 'NREQ my own '.$i,
            ]);
        }
        $removedOwn = $this->createRequestRecord($requester, $subject, [
            'topic' => 'NREQ my removed own',
            'status' => 'removed',
            'removal_reason' => 'Private reason',
        ]);

        for ($i = 0; $i < 25; $i++) {
            $upvoted = $this->createRequestRecord($other, $subject, [
                'topic' => 'NREQ my upvoted '.$i,
            ]);
            RequestUpvote::create([
                'request_id' => new ObjectId((string) $upvoted->_id),
                'user_id' => new ObjectId((string) $viewer->id),
            ]);
        }
        $removedUpvoted = $this->createRequestRecord($other, $subject, [
            'topic' => 'NREQ my removed upvoted',
            'status' => 'removed',
        ]);
        RequestUpvote::create([
            'request_id' => new ObjectId((string) $removedUpvoted->_id),
            'user_id' => new ObjectId((string) $viewer->id),
        ]);

        $my = $this->actAsNoteUser($requester)
            ->getJson('/api/requests/my')
            ->assertOk();

        $this->assertCount(20, $my->json('data'));
        $this->assertSame(20, $my->json('meta.per_page'));
        $this->assertSame(25, $my->json('meta.total'));
        $this->assertNotContains((string) $removedOwn->_id, $this->responseIds($my));
        $this->assertSame([
            'id' => (string) $requester->id,
            'name' => $requester->name,
        ], $my->json('data.0.requester'));
        $this->assertArrayNotHasKey('requester_id', $my->json('data.0'));
        $this->assertSafeRequestPayload($my);

        $myUpvoted = $this->actAsNoteUser($viewer)
            ->getJson('/api/requests/my-upvoted')
            ->assertOk();

        $this->assertCount(20, $myUpvoted->json('data'));
        $this->assertSame(20, $myUpvoted->json('meta.per_page'));
        $this->assertSame(25, $myUpvoted->json('meta.total'));
        $this->assertNotContains((string) $removedUpvoted->_id, $this->responseIds($myUpvoted));
        $this->assertTrue($myUpvoted->json('data.0.my_upvoted'));
        $this->assertSafeRequestPayload($myUpvoted);
    }

    public function test_notification_types_include_request_events(): void
    {
        $this->assertContains('request_fulfilled', Notification::TYPES);
        $this->assertContains('request_removed', Notification::TYPES);
    }
}
