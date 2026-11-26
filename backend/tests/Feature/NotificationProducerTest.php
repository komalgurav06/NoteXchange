<?php

namespace Tests\Feature;

use App\Models\NoteRequest;
use App\Models\Notification;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use MongoDB\BSON\ObjectId;
use Tests\Support\InteractsWithNotes;
use Tests\TestCase;

class NotificationProducerTest extends TestCase
{
    use InteractsWithNotes;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpNoteEnvironment();
        $this->clearRequestData();
    }

    protected function tearDown(): void
    {
        $this->clearRequestData();
        $this->tearDownNoteEnvironment();
        parent::tearDown();
    }

    public function test_user_approval_creates_one_registration_approved_notification(): void
    {
        $admin = $this->createNoteUser('super_admin');
        $student = $this->createNoteUser('student', 'pending');

        $this->actAsNoteUser($admin)
            ->postJson('/api/admin/users/'.$student->id.'/approve')
            ->assertOk();

        $this->actAsNoteUser($admin)
            ->postJson('/api/admin/users/'.$student->id.'/approve')
            ->assertStatus(409);

        $notification = $this->assertSingleNotification($student, 'registration_approved', ['status']);
        $this->assertSame('approved', $notification->data['status']);
        $this->assertNull($notification->dedupe_key);
    }

    public function test_user_rejection_creates_one_registration_rejected_notification_without_reason_in_data(): void
    {
        $admin = $this->createNoteUser('super_admin');
        $student = $this->createNoteUser('student', 'pending');
        $reason = 'The submitted ID card was not readable.';

        $this->actAsNoteUser($admin)
            ->postJson('/api/admin/users/'.$student->id.'/reject', ['reason' => $reason])
            ->assertOk();

        $this->actAsNoteUser($admin)
            ->postJson('/api/admin/users/'.$student->id.'/reject', ['reason' => $reason])
            ->assertStatus(409);

        $notification = $this->assertSingleNotification($student, 'registration_rejected', ['status']);
        $this->assertSame('rejected', $notification->data['status']);
        $this->assertStringNotContainsString($reason, (string) json_encode($notification->data));
    }

    public function test_user_suspension_creates_one_user_suspended_notification_without_reason_in_data(): void
    {
        $admin = $this->createNoteUser('super_admin');
        $student = $this->createNoteUser();
        $reason = 'Repeated violations of the community rules.';

        $this->actAsNoteUser($admin)
            ->postJson('/api/admin/users/'.$student->id.'/suspend', ['reason' => $reason])
            ->assertOk();

        $this->actAsNoteUser($admin)
            ->postJson('/api/admin/users/'.$student->id.'/suspend', ['reason' => $reason])
            ->assertStatus(409);

        $notification = $this->assertSingleNotification($student, 'user_suspended', ['status']);
        $this->assertSame('suspended', $notification->data['status']);
        $this->assertStringNotContainsString($reason, (string) json_encode($notification->data));
    }

    public function test_comment_reply_creates_one_deduplicated_notification_for_the_parent_author(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $uploader = $this->createNoteUser();
        $parentAuthor = $this->createNoteUser();
        $replier = $this->createNoteUser();
        $note = $this->createNoteRecord($uploader, $subject);

        $parentId = $this->actAsNoteUser($parentAuthor)
            ->postJson('/api/notes/'.$note->id.'/comments', ['body' => 'Parent comment body'])
            ->assertCreated()
            ->json('data.id');

        $replyId = $this->actAsNoteUser($replier)
            ->postJson('/api/notes/'.$note->id.'/comments', [
                'body' => 'Reply content',
                'parent_id' => $parentId,
            ])
            ->assertCreated()
            ->json('data.id');

        $notification = $this->assertSingleNotification($parentAuthor, 'comment_reply', ['note_id', 'comment_id']);
        $this->assertSame((string) $note->id, $notification->data['note_id']);
        $this->assertSame($replyId, $notification->data['comment_id']);
        $this->assertSame('comment_reply:'.$replyId, $notification->dedupe_key);

        $again = Notification::updateOrCreate(
            ['dedupe_key' => $notification->dedupe_key],
            [
                'user_id' => new ObjectId((string) $parentAuthor->id),
                'type' => 'comment_reply',
                'title' => $notification->title,
                'body' => $notification->body,
                'data' => $notification->data,
            ],
        );

        $this->assertSame((string) $notification->id, (string) $again->id);
        $this->assertSame(1, Notification::where('user_id', new ObjectId((string) $parentAuthor->id))->count());
    }

    public function test_request_fulfillment_creates_one_notification_for_the_requester(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $requester = $this->createNoteUser();
        $fulfiller = $this->createNoteUser();
        $noteRequest = $this->createRequestRecord($requester, $subject, ['created_at' => now()->subHour()]);
        $note = $this->createNoteRecord($fulfiller, $subject, ['created_at' => now()->subMinute()]);
        $url = '/api/requests/'.$noteRequest->_id.'/fulfill';

        $this->actAsNoteUser($fulfiller)
            ->postJson($url, ['note_id' => (string) $note->id])
            ->assertOk();

        $this->actAsNoteUser($fulfiller)
            ->postJson($url, ['note_id' => (string) $note->id])
            ->assertStatus(409);

        $notification = $this->assertSingleNotification($requester, 'request_fulfilled', ['request_id', 'note_id']);
        $this->assertSame((string) $noteRequest->_id, $notification->data['request_id']);
        $this->assertSame((string) $note->id, $notification->data['note_id']);
        $this->assertSame('request_fulfilled:'.(string) $noteRequest->_id, $notification->dedupe_key);
    }

    public function test_request_removal_creates_one_generic_notification_without_the_admin_reason(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $requester = $this->createNoteUser();
        $admin = $this->createNoteUser('super_admin');
        $noteRequest = $this->createRequestRecord($requester, $subject);
        $reason = 'Off topic and spammy request';
        $url = '/api/admin/requests/'.$noteRequest->_id;

        $this->actAsNoteUser($admin)
            ->deleteJson($url, ['reason' => $reason])
            ->assertOk();

        $this->actAsNoteUser($admin)
            ->deleteJson($url, ['reason' => $reason])
            ->assertStatus(409);

        $notification = $this->assertSingleNotification($requester, 'request_removed', ['request_id']);
        $this->assertSame((string) $noteRequest->_id, $notification->data['request_id']);
        $this->assertSame('request_removed:'.(string) $noteRequest->_id, $notification->dedupe_key);
        $this->assertStringNotContainsString($reason, $notification->title);
        $this->assertStringNotContainsString($reason, $notification->body);
        $this->assertStringNotContainsString($reason, (string) json_encode($notification->data));
    }

    public function test_subject_approval_creates_one_notification_with_ids_and_status_only(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $student = $this->createNoteUser();
        $admin = $this->createNoteUser('super_admin');
        $suggestion = $this->suggestSubject($student, $department, $semester, 'Data Structures');
        $url = '/api/admin/subjects/'.$suggestion->id.'/approve';

        $this->actAsNoteUser($admin)
            ->postJson($url, ['code' => 'NTEST-APPROVED-1'])
            ->assertOk();

        $this->actAsNoteUser($admin)
            ->postJson($url, ['code' => 'NTEST-APPROVED-2'])
            ->assertStatus(409);

        $notification = $this->assertSingleNotification($student, 'subject_approved', ['subject_id', 'status']);
        $this->assertSame((string) $suggestion->id, $notification->data['subject_id']);
        $this->assertSame('approved', $notification->data['status']);
    }

    public function test_subject_rejection_creates_one_notification_with_ids_and_status_only(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $student = $this->createNoteUser();
        $admin = $this->createNoteUser('super_admin');
        $suggestion = $this->suggestSubject($student, $department, $semester, 'Data Structures');
        $reason = 'This subject is already covered elsewhere.';
        $url = '/api/admin/subjects/'.$suggestion->id.'/reject';

        $this->actAsNoteUser($admin)
            ->postJson($url, ['reason' => $reason])
            ->assertOk();

        $this->actAsNoteUser($admin)
            ->postJson($url, ['reason' => $reason])
            ->assertStatus(409);

        $notification = $this->assertSingleNotification($student, 'subject_rejected', ['subject_id', 'status']);
        $this->assertSame((string) $suggestion->id, $notification->data['subject_id']);
        $this->assertSame('rejected', $notification->data['status']);
        $this->assertStringNotContainsString($reason, (string) json_encode($notification->data));
    }

    private function assertSingleNotification(User $user, string $type, array $expectedDataKeys): Notification
    {
        $notifications = Notification::where('user_id', new ObjectId((string) $user->id))
            ->where('type', $type)
            ->get();

        $this->assertCount(1, $notifications);

        $notification = $notifications->first();

        $this->assertInstanceOf(ObjectId::class, $notification->getRawOriginal('user_id'));
        $this->assertSame($expectedDataKeys, array_keys((array) $notification->data));

        foreach ($notification->data as $value) {
            $this->assertIsString($value);
            $this->assertTrue(
                preg_match('/^[a-f0-9]{24}$/i', $value) === 1
                || preg_match('/^[a-z][a-z_]*$/', $value) === 1,
            );
        }

        return $notification;
    }

    private function createRequestRecord(User $requester, $subject, array $overrides = []): NoteRequest
    {
        $topic = $overrides['topic'] ?? 'NREQ notification test '.Str::upper(Str::random(8));
        $createdAt = $overrides['created_at'] ?? now();
        unset($overrides['created_at']);

        $noteRequest = new NoteRequest;
        $noteRequest->fill([
            'topic' => $topic,
            'description' => 'Notification producer test request.',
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

    private function suggestSubject(User $student, $department, $semester, string $name)
    {
        $this->actAsNoteUser($student)
            ->postJson('/api/subjects/suggest', [
                'department_id' => (string) $department->id,
                'semester_id' => (string) $semester->id,
                'name' => $name,
            ])
            ->assertCreated();

        return Subject::where('suggestion_status', 'pending')
            ->where('suggested_by', new ObjectId((string) $student->id))
            ->orderBy('created_at', 'desc')
            ->firstOrFail();
    }

    private function clearRequestData(): void
    {
        DB::connection('mongodb')->table('requests')->delete();
        DB::connection('mongodb')->table('request_upvotes')->delete();
        DB::connection('mongodb')->table('notifications')->delete();
        DB::connection('mongodb')->table('audit_logs')->delete();
    }
}
