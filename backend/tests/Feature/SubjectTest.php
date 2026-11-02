<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Subject;
use Illuminate\Support\Str;
use MongoDB\BSON\ObjectId;
use Tests\Support\InteractsWithNotes;
use Tests\TestCase;

class SubjectTest extends TestCase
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

    public function test_subjects_endpoint_returns_only_active_subjects_with_safe_fields(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $otherDepartment = $this->createNoteDepartment();
        $otherSemester = $this->createNoteSemester($otherDepartment);

        $active = $this->createNoteSubject($department, $semester);
        $inactive = $this->createNoteSubject($department, $semester, false);
        $other = $this->createNoteSubject($otherDepartment, $otherSemester);

        $user = $this->createNoteUser();
        $suspended = $this->createNoteUser('student', 'suspended');

        $this->getJson('/api/subjects')->assertUnauthorized();

        $this->actAsNoteUser($suspended)->getJson('/api/subjects')->assertForbidden();

        $response = $this->actAsNoteUser($user)
            ->getJson('/api/subjects')
            ->assertOk();

        $ids = collect($response->json('data'))->pluck('id')->all();

        $this->assertContains((string) $active->id, $ids);
        $this->assertContains((string) $other->id, $ids);
        $this->assertNotContains((string) $inactive->id, $ids);

        $row = collect($response->json('data'))->firstWhere('id', (string) $active->id);

        $this->assertEqualsCanonicalizing(
            ['id', 'code', 'name', 'department_id', 'semester_id'],
            array_keys($row),
        );
        $this->assertSame((string) $department->id, $row['department_id']);
        $this->assertSame((string) $semester->id, $row['semester_id']);

        $filtered = $this->actAsNoteUser($user)
            ->getJson('/api/subjects?department_id='.$department->id.'&semester_id='.$semester->id)
            ->assertOk();

        $filteredIds = collect($filtered->json('data'))->pluck('id')->all();

        $this->assertContains((string) $active->id, $filteredIds);
        $this->assertNotContains((string) $other->id, $filteredIds);
    }

    public function test_admin_subject_endpoints_are_super_admin_only(): void
    {
        $student = $this->createNoteUser();
        $moderator = $this->createNoteUser('moderator');
        $admin = $this->createNoteUser('super_admin');
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);

        $this->getJson('/api/admin/subjects')->assertUnauthorized();
        $this->postJson('/api/admin/subjects', [])->assertUnauthorized();
        $this->patchJson('/api/admin/subjects/'.$subject->id, [])->assertUnauthorized();

        foreach ([$student, $moderator] as $user) {
            $this->actAsNoteUser($user)->getJson('/api/admin/subjects')->assertForbidden();
            $this->actAsNoteUser($user)->postJson('/api/admin/subjects', [])->assertForbidden();
            $this->actAsNoteUser($user)->patchJson('/api/admin/subjects/'.$subject->id, [])->assertForbidden();
        }

        $this->actAsNoteUser($admin)
            ->getJson('/api/admin/subjects')
            ->assertOk()
            ->assertJsonPath('meta.per_page', 20);
    }

    public function test_admin_can_create_a_subject_and_audit_the_change(): void
    {
        $admin = $this->createNoteUser('super_admin');
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $otherDepartment = $this->createNoteDepartment();
        $otherSemester = $this->createNoteSemester($otherDepartment);

        $this->actAsNoteUser($admin)
            ->postJson('/api/admin/subjects', [
                'department_id' => (string) $department->id,
                'semester_id' => (string) $otherSemester->id,
                'code' => 'NTEST101',
                'name' => 'NTEST Subject',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('semester_id');

        $this->actAsNoteUser($admin)
            ->postJson('/api/admin/subjects', [
                'department_id' => 'not-an-object-id',
                'semester_id' => (string) $semester->id,
                'code' => 'NTEST101',
                'name' => 'NTEST Subject',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('department_id');

        $this->actAsNoteUser($admin)
            ->postJson('/api/admin/subjects', [
                'department_id' => (string) $department->id,
                'semester_id' => (string) $semester->id,
                'code' => 'ntest101',
                'name' => 'NTEST Subject',
                'description' => 'A development test subject.',
            ])
            ->assertCreated()
            ->assertJsonPath('data.code', 'NTEST101')
            ->assertJsonPath('data.is_active', true);

        $subject = Subject::where('code', 'NTEST101')->first();

        $this->assertNotNull($subject);
        $this->assertSame((string) $admin->id, (string) $subject->created_by);
        $this->assertSame((string) $department->id, (string) $subject->department_id);
        $this->assertSame((string) $semester->id, (string) $subject->semester_id);

        $audit = AuditLog::where('action', 'master_data_changed')
            ->where('target_id', new ObjectId((string) $subject->id))
            ->first();

        $this->assertNotNull($audit);
        $this->assertSame('subject', $audit->target_type);
        $this->assertSame('NTEST101', $audit->after['code']);
        $this->assertTrue($audit->after['is_active']);

        $this->actAsNoteUser($admin)
            ->postJson('/api/admin/subjects', [
                'department_id' => (string) $department->id,
                'semester_id' => (string) $semester->id,
                'code' => 'NTEST101',
                'name' => 'NTEST Duplicate',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('code');

        $this->assertSame(1, Subject::where('code', 'NTEST101')->count());
    }

    public function test_admin_can_update_name_description_and_active_state(): void
    {
        $admin = $this->createNoteUser('super_admin');
        $user = $this->createNoteUser();
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);

        $this->actAsNoteUser($admin)
            ->patchJson('/api/admin/subjects/'.$subject->id, [
                'name' => 'NTEST Updated Subject',
                'description' => 'Updated description.',
                'is_active' => false,
                'code' => 'IGNORED',
            ])
            ->assertOk()
            ->assertJsonPath('data.name', 'NTEST Updated Subject')
            ->assertJsonPath('data.description', 'Updated description.')
            ->assertJsonPath('data.is_active', false)
            ->assertJsonPath('data.code', $subject->code);

        $subject->refresh();

        $this->assertSame('NTEST Updated Subject', $subject->name);
        $this->assertSame('Updated description.', $subject->description);
        $this->assertFalse($subject->is_active);
        $this->assertSame(1, AuditLog::where('action', 'master_data_changed')->count());

        $public = $this->actAsNoteUser($user)->getJson('/api/subjects')->assertOk();
        $this->assertNotContains((string) $subject->id, collect($public->json('data'))->pluck('id')->all());

        $inactive = $this->actAsNoteUser($admin)
            ->getJson('/api/admin/subjects?is_active=0')
            ->assertOk();

        $this->assertContains((string) $subject->id, collect($inactive->json('data'))->pluck('id')->all());

        $this->actAsNoteUser($admin)
            ->patchJson('/api/admin/subjects/not-an-object-id', ['name' => 'NTEST Missing'])
            ->assertNotFound();
    }

    public function test_admin_subject_list_is_paginated_and_filterable(): void
    {
        $admin = $this->createNoteUser('super_admin');
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);

        for ($index = 0; $index < 21; $index++) {
            Subject::create([
                'department_id' => new ObjectId((string) $department->id),
                'semester_id' => new ObjectId((string) $semester->id),
                'code' => 'NTESTPAGE-'.Str::upper(Str::random(8)),
                'name' => 'NTEST Page Subject '.$index,
                'is_active' => true,
            ]);
        }

        $response = $this->actAsNoteUser($admin)
            ->getJson('/api/admin/subjects?department_id='.$department->id.'&semester_id='.$semester->id.'&is_active=1')
            ->assertOk();

        $this->assertCount(20, $response->json('data'));
        $this->assertSame(21, $response->json('meta.total'));
        $this->assertSame(2, $response->json('meta.last_page'));

        $this->actAsNoteUser($admin)
            ->getJson('/api/admin/subjects?department_id[]='.$department->id)
            ->assertStatus(422);
    }
}
