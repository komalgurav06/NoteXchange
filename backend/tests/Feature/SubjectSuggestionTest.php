<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Department;
use App\Models\Notification;
use App\Models\Semester;
use App\Models\Subject;
use MongoDB\BSON\ObjectId;
use Tests\Support\InteractsWithNotes;
use Tests\TestCase;

class SubjectSuggestionTest extends TestCase
{
    use InteractsWithNotes;

    protected function setUp(): void
    {
        parent::setUp();

        $this->setUpNoteEnvironment();
    }

    protected function tearDown(): void
    {
        $this->tearDownNoteEnvironment();

        parent::tearDown();
    }

    public function test_a_student_can_suggest_a_new_subject_with_only_the_expected_fields(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $student = $this->createNoteUser();

        $response = $this->actAsNoteUser($student)
            ->postJson('/api/subjects/suggest', [
                'department_id' => (string) $department->id,
                'semester_id' => (string) $semester->id,
                'name' => '  Data   Structures  ',
                'is_active' => true,
                'suggestion_status' => 'approved',
                'suggested_by' => str_repeat('a', 24),
            ])
            ->assertCreated()
            ->assertJsonPath('data.name', 'Data Structures')
            ->assertJsonPath('data.department_id', (string) $department->id)
            ->assertJsonPath('data.semester_id', (string) $semester->id)
            ->assertJsonPath('data.suggestion_status', 'pending');

        $this->assertSame(
            ['id', 'name', 'department_id', 'semester_id', 'suggestion_status'],
            array_keys($response->json('data')),
        );

        $subject = Subject::where('name', 'Data Structures')->first();

        $this->assertNotNull($subject);
        $this->assertSame((string) $subject->id, $response->json('data.id'));
        $this->assertStringStartsWith('SUGG-', $subject->code);
        $this->assertSame(11, strlen($subject->code));
        $this->assertFalse($subject->is_active);
        $this->assertSame('pending', $subject->suggestion_status);
        $this->assertSame((string) $student->id, (string) $subject->suggested_by);
        $this->assertNull($subject->created_by);
        $this->assertSame((string) $department->id, (string) $subject->department_id);
        $this->assertSame((string) $semester->id, (string) $subject->semester_id);
    }

    public function test_an_active_subject_with_the_same_name_case_insensitively_returns_its_id(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $student = $this->createNoteUser();
        $active = $this->createSubject($department, $semester, 'Data Structures', 'NTEST-ACTIVE-1');

        $this->actAsNoteUser($student)
            ->postJson('/api/subjects/suggest', [
                'department_id' => (string) $department->id,
                'semester_id' => (string) $semester->id,
                'name' => 'data   STRUCTURES',
            ])
            ->assertStatus(409)
            ->assertJsonPath('subject.id', (string) $active->id)
            ->assertJsonPath('subject.name', 'Data Structures');

        $this->assertSame(1, Subject::where('name', 'Data Structures')->count());
    }

    public function test_a_duplicate_pending_suggestion_returns_a_generic_conflict(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $student = $this->createNoteUser();
        $other = $this->createNoteUser();
        $payload = [
            'department_id' => (string) $department->id,
            'semester_id' => (string) $semester->id,
            'name' => 'Data Structures',
        ];

        $this->actAsNoteUser($student)
            ->postJson('/api/subjects/suggest', $payload)
            ->assertCreated();

        $this->actAsNoteUser($other)
            ->postJson('/api/subjects/suggest', [
                'department_id' => $payload['department_id'],
                'semester_id' => $payload['semester_id'],
                'name' => '  data   structures ',
            ])
            ->assertStatus(409)
            ->assertJsonPath('message', 'A suggestion for this subject is already pending.')
            ->assertJsonMissingPath('subject');

        $this->assertSame(1, Subject::where('suggestion_status', 'pending')->count());
    }

    public function test_the_sixth_suggestion_in_a_day_returns_429(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $student = $this->createNoteUser();

        $this->actAsNoteUser($student);

        for ($index = 0; $index < 5; $index++) {
            $this->postJson('/api/subjects/suggest', [
                'department_id' => (string) $department->id,
                'semester_id' => (string) $semester->id,
                'name' => 'Test Subject '.$index,
            ])->assertCreated();
        }

        $this->postJson('/api/subjects/suggest', [
            'department_id' => (string) $department->id,
            'semester_id' => (string) $semester->id,
            'name' => 'Test Subject Sixth',
        ])->assertStatus(429);
    }

    public function test_guests_and_suspended_users_cannot_suggest(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $suspended = $this->createNoteUser('student', 'suspended');
        $payload = [
            'department_id' => (string) $department->id,
            'semester_id' => (string) $semester->id,
            'name' => 'Data Structures',
        ];

        $this->postJson('/api/subjects/suggest', $payload)->assertUnauthorized();

        $this->actAsNoteUser($suspended)
            ->postJson('/api/subjects/suggest', $payload)
            ->assertForbidden();

        $this->assertSame(0, Subject::where('code', 'like', 'SUGG-%')->count());
    }

    public function test_students_cannot_use_admin_subject_moderation_endpoints(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $student = $this->createNoteUser();
        $subject = $this->createSubject($department, $semester, 'Data Structures', 'SUGG-ABC123', [
            'suggested_by' => new ObjectId((string) $student->id),
            'suggestion_status' => 'pending',
            'is_active' => false,
        ]);

        $this->actAsNoteUser($student)
            ->getJson('/api/admin/subjects?suggestion_status=pending')
            ->assertForbidden();

        $this->actAsNoteUser($student)
            ->postJson('/api/admin/subjects/'.$subject->id.'/approve', ['code' => 'NTEST-STUDENT1'])
            ->assertForbidden();

        $this->actAsNoteUser($student)
            ->postJson('/api/admin/subjects/'.$subject->id.'/reject', ['reason' => 'Not needed here.'])
            ->assertForbidden();
    }

    public function test_approve_requires_a_unique_final_code_and_activates_notifies_and_audits(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $student = $this->createNoteUser();
        $admin = $this->createNoteUser('super_admin');
        $suggestion = $this->suggest($student, $department, $semester, 'Data Structures');
        $this->createSubject($department, $semester, 'Taken Subject', 'NTEST-TAKEN-1');

        $this->actAsNoteUser($admin)
            ->postJson('/api/admin/subjects/'.$suggestion->id.'/approve', [
                'code' => 'NTEST-TAKEN-1',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('code');

        $suggestion->refresh();

        $this->assertSame('pending', $suggestion->suggestion_status);
        $this->assertFalse($suggestion->is_active);

        $this->actAsNoteUser($admin)
            ->postJson('/api/admin/subjects/'.$suggestion->id.'/approve', [
                'name' => '  Applied   Mathematics ',
                'code' => 'ntest-new-1',
            ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Applied Mathematics')
            ->assertJsonPath('data.code', 'NTEST-NEW-1')
            ->assertJsonPath('data.is_active', true)
            ->assertJsonPath('data.suggestion_status', 'approved');

        $suggestion->refresh();

        $this->assertSame('Applied Mathematics', $suggestion->name);
        $this->assertSame('NTEST-NEW-1', $suggestion->code);
        $this->assertTrue($suggestion->is_active);
        $this->assertSame('approved', $suggestion->suggestion_status);

        $audit = AuditLog::where('action', 'master_data_changed')
            ->where('target_id', new ObjectId((string) $suggestion->id))
            ->first();

        $this->assertNotNull($audit);
        $this->assertSame('subject', $audit->target_type);
        $this->assertSame('NTEST-NEW-1', $audit->after['code']);
        $this->assertSame('approved', $audit->after['suggestion_status']);

        $notification = Notification::where('user_id', new ObjectId((string) $student->id))
            ->where('type', 'subject_approved')
            ->first();

        $this->assertNotNull($notification);
        $this->assertSame((string) $suggestion->id, $notification->data['subject_id']);

        $public = $this->actAsNoteUser($student)->getJson('/api/subjects')->assertOk();
        $this->assertContains((string) $suggestion->id, collect($public->json('data'))->pluck('id')->all());

        $approved = $this->actAsNoteUser($admin)
            ->getJson('/api/admin/subjects?suggestion_status=approved')
            ->assertOk();
        $this->assertContains((string) $suggestion->id, collect($approved->json('data'))->pluck('id')->all());
    }

    public function test_reject_requires_a_reason_keeps_the_subject_inactive_and_notifies(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $student = $this->createNoteUser();
        $admin = $this->createNoteUser('super_admin');
        $suggestion = $this->suggest($student, $department, $semester, 'Data Structures');

        $pending = $this->actAsNoteUser($admin)
            ->getJson('/api/admin/subjects?suggestion_status=pending')
            ->assertOk();
        $this->assertContains((string) $suggestion->id, collect($pending->json('data'))->pluck('id')->all());

        $this->actAsNoteUser($admin)
            ->postJson('/api/admin/subjects/'.$suggestion->id.'/reject', ['reason' => 'bad'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('reason');

        $this->actAsNoteUser($admin)
            ->postJson('/api/admin/subjects/'.$suggestion->id.'/reject', [
                'reason' => 'This subject is already covered elsewhere.',
            ])
            ->assertOk()
            ->assertJsonPath('data.suggestion_status', 'rejected')
            ->assertJsonPath('data.is_active', false);

        $suggestion->refresh();

        $this->assertSame('rejected', $suggestion->suggestion_status);
        $this->assertFalse($suggestion->is_active);

        $audit = AuditLog::where('action', 'master_data_changed')
            ->where('target_id', new ObjectId((string) $suggestion->id))
            ->first();

        $this->assertNotNull($audit);
        $this->assertSame('rejected', $audit->after['suggestion_status']);
        $this->assertSame('This subject is already covered elsewhere.', $audit->after['reason']);

        $notification = Notification::where('user_id', new ObjectId((string) $student->id))
            ->where('type', 'subject_rejected')
            ->first();

        $this->assertNotNull($notification);
        $this->assertSame((string) $suggestion->id, $notification->data['subject_id']);

        $public = $this->actAsNoteUser($student)->getJson('/api/subjects')->assertOk();
        $this->assertNotContains((string) $suggestion->id, collect($public->json('data'))->pluck('id')->all());

        $rejected = $this->actAsNoteUser($admin)
            ->getJson('/api/admin/subjects?suggestion_status=rejected')
            ->assertOk();
        $this->assertContains((string) $suggestion->id, collect($rejected->json('data'))->pluck('id')->all());

        $this->actAsNoteUser($admin)
            ->getJson('/api/admin/subjects?suggestion_status=invalid')
            ->assertStatus(422);
    }

    public function test_approving_or_rejecting_a_non_pending_subject_returns_409(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $student = $this->createNoteUser();
        $admin = $this->createNoteUser('super_admin');
        $suggestion = $this->suggest($student, $department, $semester, 'Data Structures');

        $this->actAsNoteUser($admin)
            ->postJson('/api/admin/subjects/'.$suggestion->id.'/approve', ['code' => 'NTEST-FIRST-1'])
            ->assertOk();

        $this->actAsNoteUser($admin)
            ->postJson('/api/admin/subjects/'.$suggestion->id.'/approve', ['code' => 'NTEST-SECOND-1'])
            ->assertStatus(409);

        $this->actAsNoteUser($admin)
            ->postJson('/api/admin/subjects/'.$suggestion->id.'/reject', ['reason' => 'Too late to reject.'])
            ->assertStatus(409);

        $adminSubject = $this->actAsNoteUser($admin)
            ->postJson('/api/admin/subjects', [
                'department_id' => (string) $department->id,
                'semester_id' => (string) $semester->id,
                'code' => 'NTEST-ADMIN-1',
                'name' => 'Admin Subject',
            ])
            ->assertCreated()
            ->json('data');

        $this->actAsNoteUser($admin)
            ->postJson('/api/admin/subjects/'.$adminSubject['id'].'/approve', ['code' => 'NTEST-ADMIN-2'])
            ->assertStatus(409);
    }

    public function test_a_note_cannot_be_uploaded_to_a_pending_subject(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $student = $this->createNoteUser();
        $suggestion = $this->suggest($student, $department, $semester, 'Data Structures');

        $this->actAsNoteUser($student)
            ->post('/api/notes', $this->notePayload($suggestion, self::pdfBytes('Pending subject')), [
                'Accept' => 'application/json',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('subject_id');
    }

    /**
     * @param  array<string, mixed>  $overrides
     */
    private function createSubject(Department $department, Semester $semester, string $name, string $code, array $overrides = []): Subject
    {
        $subject = new Subject;
        $subject->fill([
            'department_id' => new ObjectId((string) $department->id),
            'semester_id' => new ObjectId((string) $semester->id),
            'code' => $code,
            'name' => $name,
            'is_active' => true,
        ]);
        $subject->forceFill($overrides);
        $subject->save();

        return $subject;
    }

    private function suggest($student, Department $department, Semester $semester, string $name): Subject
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
}
