<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Department;
use App\Models\Notification;
use App\Models\Semester;
use App\Models\User;
use App\Services\IdCardStorage;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use MongoDB\BSON\ObjectId;
use RuntimeException;
use Tests\Support\FakeIdCardStorage;
use Tests\TestCase;

class AdminUserManagementTest extends TestCase
{
    private const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

    private FakeIdCardStorage $storage;

    protected function setUp(): void
    {
        parent::setUp();

        $this->cleanupTestData();

        $this->storage = new FakeIdCardStorage;
        $this->app->instance(IdCardStorage::class, $this->storage);

        $this->withHeaders(['Origin' => 'http://localhost:5173']);
        $this->withCredentials();
    }

    protected function tearDown(): void
    {
        $this->cleanupTestData();

        parent::tearDown();
    }

    public function test_guests_get_401_on_every_admin_endpoint(): void
    {
        foreach ($this->adminEndpoints() as [$method, $uri, $payload]) {
            $this->callEndpoint($method, $uri, $payload)->assertUnauthorized();
        }
    }

    public function test_students_and_moderators_get_403_on_every_admin_endpoint(): void
    {
        $student = $this->createUser(['role' => 'student', 'status' => 'approved']);
        $moderator = $this->createUser(['role' => 'moderator', 'status' => 'approved']);

        foreach ([$student, $moderator] as $user) {
            $this->actAs($user);

            foreach ($this->adminEndpoints($user->id) as [$method, $uri, $payload]) {
                $this->callEndpoint($method, $uri, $payload)->assertForbidden();
            }

            auth()->forgetGuards();
        }
    }

    public function test_super_admin_lists_pending_registrations_with_safe_fields_only(): void
    {
        $admin = $this->createUser(['role' => 'super_admin', 'status' => 'approved']);
        $department = $this->createDepartment();
        $semester = $this->createSemester($department);
        $student = $this->createStudentWithCard($department, $semester, 'pending');

        $response = $this->actAs($admin)
            ->getJson('/api/admin/registrations?status=pending')
            ->assertOk();

        $row = collect($response->json('data'))->firstWhere('id', (string) $student->id);

        $this->assertNotNull($row);
        $this->assertEqualsCanonicalizing([
            'id',
            'name',
            'email',
            'enrollment_number',
            'department',
            'semester',
            'status',
            'created_at',
            'rejection_reason',
            'suspension_reason',
            'has_id_card',
        ], array_keys($row));

        $this->assertSame($student->name, $row['name']);
        $this->assertSame($student->email, $row['email']);
        $this->assertSame($student->enrollment_number, $row['enrollment_number']);
        $this->assertSame((string) $department->id, $row['department']['id']);
        $this->assertSame($department->code, $row['department']['code']);
        $this->assertSame((string) $semester->id, $row['semester']['id']);
        $this->assertSame('pending', $row['status']);
        $this->assertTrue($row['has_id_card']);
        $this->assertSame(20, $response->json('meta.per_page'));

        $json = $response->getContent();

        foreach (['id_card_public_id', 'id_card_hash', 'password', 'remember_token', 'id-cards/private-'] as $forbidden) {
            $this->assertStringNotContainsString($forbidden, $json);
        }
    }

    public function test_approve_creates_audit_log_notification_and_allows_login(): void
    {
        $admin = $this->createUser(['role' => 'super_admin', 'status' => 'approved']);
        $department = $this->createDepartment();
        $semester = $this->createSemester($department);
        $student = $this->createStudentWithCard($department, $semester, 'pending');

        $response = $this->actAs($admin)
            ->postJson("/api/admin/users/{$student->id}/approve")
            ->assertOk()
            ->assertJsonPath('data.id', (string) $student->id)
            ->assertJsonPath('data.status', 'approved');

        $student->refresh();

        $this->assertSame('approved', $student->status);
        $this->assertSame((string) $admin->id, (string) $student->approved_by);
        $this->assertNotNull($student->approved_at);
        $this->assertNotNull($student->status_changed_at);

        $audit = AuditLog::where('action', 'user_approved')
            ->where('target_id', new ObjectId($student->id))
            ->first();

        $this->assertNotNull($audit);
        $this->assertSame((string) $admin->id, (string) $audit->actor_id);
        $this->assertSame('super_admin', $audit->actor_role);
        $this->assertSame('user', $audit->target_type);
        $this->assertSame('pending', $audit->before['status']);
        $this->assertSame('approved', $audit->after['status']);

        $notification = Notification::where('user_id', new ObjectId($student->id))
            ->where('type', 'registration_approved')
            ->first();

        $this->assertNotNull($notification);

        auth()->forgetGuards();

        $this->postJson('/api/login', [
            'email' => $student->email,
            'password' => 'password123',
        ])->assertOk()
            ->assertJsonPath('user.status', 'approved');

        $this->assertAuthenticatedAs($student);

        unset($response);
    }

    public function test_reject_requires_reason_and_rejected_student_cannot_log_in(): void
    {
        $admin = $this->createUser(['role' => 'super_admin', 'status' => 'approved']);
        $student = $this->createUser(['status' => 'pending', 'email' => 'admin-test-reject@example.com']);

        $this->actAs($admin)
            ->postJson("/api/admin/users/{$student->id}/reject")
            ->assertStatus(422)
            ->assertJsonValidationErrors('reason');

        $this->actAs($admin)
            ->postJson("/api/admin/users/{$student->id}/reject", ['reason' => 'abc'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('reason');

        $reason = 'The ID card was not readable.';

        $this->actAs($admin)
            ->postJson("/api/admin/users/{$student->id}/reject", ['reason' => $reason])
            ->assertOk()
            ->assertJsonPath('data.status', 'rejected')
            ->assertJsonPath('data.rejection_reason', $reason);

        $student->refresh();

        $this->assertSame('rejected', $student->status);
        $this->assertSame($reason, $student->rejection_reason);
        $this->assertSame((string) $admin->id, (string) $student->rejected_by);
        $this->assertNotNull($student->rejected_at);
        $this->assertNotNull($student->status_changed_at);

        $this->assertSame(1, AuditLog::where('action', 'user_rejected')->count());
        $this->assertSame(1, Notification::where('type', 'registration_rejected')->count());

        auth()->forgetGuards();

        $this->postJson('/api/login', [
            'email' => $student->email,
            'password' => 'password123',
        ])->assertForbidden()
            ->assertJsonPath('message', 'Your account has been rejected.');
    }

    public function test_invalid_transitions_return_409(): void
    {
        $admin = $this->createUser(['role' => 'super_admin', 'status' => 'approved']);
        $approved = $this->createUser(['status' => 'approved']);
        $pending = $this->createUser(['status' => 'pending']);

        $this->actAs($admin)
            ->postJson("/api/admin/users/{$approved->id}/approve")
            ->assertStatus(409);

        $this->actAs($admin)
            ->postJson("/api/admin/users/{$pending->id}/suspend", ['reason' => 'A valid suspension reason.'])
            ->assertStatus(409);

        $this->actAs($admin)
            ->postJson("/api/admin/users/{$approved->id}/reactivate")
            ->assertStatus(409);

        $this->actAs($admin)
            ->postJson("/api/admin/users/{$approved->id}/reject", ['reason' => 'A valid rejection reason.'])
            ->assertStatus(409);
    }

    public function test_suspend_and_reactivate_work_and_self_suspension_is_refused(): void
    {
        $admin = $this->createUser(['role' => 'super_admin', 'status' => 'approved']);
        $student = $this->createUser(['status' => 'approved']);

        $this->actAs($admin)
            ->postJson("/api/admin/users/{$admin->id}/suspend", ['reason' => 'A valid suspension reason.'])
            ->assertStatus(409)
            ->assertJsonPath('message', 'You cannot suspend your own account.');

        $reason = 'Repeated policy violations.';

        $this->actAs($admin)
            ->postJson("/api/admin/users/{$student->id}/suspend", ['reason' => $reason])
            ->assertOk()
            ->assertJsonPath('data.status', 'suspended')
            ->assertJsonPath('data.suspension_reason', $reason);

        $student->refresh();

        $this->assertSame('suspended', $student->status);
        $this->assertSame($reason, $student->suspension_reason);
        $this->assertSame((string) $admin->id, (string) $student->suspended_by);
        $this->assertNotNull($student->suspended_at);
        $this->assertSame(1, AuditLog::where('action', 'user_suspended')->count());
        $this->assertSame(1, Notification::where('type', 'user_suspended')->count());

        $this->actAs($admin)
            ->postJson("/api/admin/users/{$student->id}/reactivate")
            ->assertOk()
            ->assertJsonPath('data.status', 'approved');

        $student->refresh();

        $this->assertSame('approved', $student->status);
        $this->assertNull($student->suspension_reason);
        $this->assertNull($student->suspended_by);
        $this->assertNull($student->suspended_at);
        $this->assertSame(1, AuditLog::where('action', 'user_reactivated')->count());
    }

    public function test_logged_in_student_who_is_suspended_gets_403_on_next_request(): void
    {
        $admin = $this->createUser(['role' => 'super_admin', 'status' => 'approved']);
        $student = $this->createUser(['status' => 'approved', 'email' => 'admin-test-session@example.com']);

        $studentCookie = $this->login($student);

        $this->getJson('/api/me')->assertOk();

        $this->actAs($admin)
            ->postJson("/api/admin/users/{$student->id}/suspend", ['reason' => 'Suspended during the session.'])
            ->assertOk();

        $this->withUnencryptedCookie(config('session.cookie'), $studentCookie);
        auth()->forgetGuards();

        $this->getJson('/api/me')->assertForbidden();
    }

    public function test_id_card_endpoint_streams_bytes_and_writes_audit_log(): void
    {
        $admin = $this->createUser(['role' => 'super_admin', 'status' => 'approved']);
        $department = $this->createDepartment();
        $semester = $this->createSemester($department);
        $student = $this->createStudentWithCard($department, $semester, 'approved');
        $bytes = base64_decode(self::PNG);

        $response = $this->actAs($admin)
            ->getJson("/api/admin/users/{$student->id}/id-card")
            ->assertOk();

        $response->assertHeader('Content-Type', 'image/png')
            ->assertHeader('Cache-Control', 'no-store, private')
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('Content-Disposition', 'inline; filename="id-card"');

        $this->assertSame($bytes, $response->getContent());

        $audit = AuditLog::where('action', 'id_card_viewed')
            ->where('target_id', new ObjectId($student->id))
            ->first();

        $this->assertNotNull($audit);
        $this->assertSame((string) $admin->id, (string) $audit->actor_id);

        $this->actAs($student)
            ->getJson("/api/admin/users/{$student->id}/id-card")
            ->assertForbidden();
    }

    public function test_id_card_endpoint_returns_generic_errors_without_leaking_details(): void
    {
        $admin = $this->createUser(['role' => 'super_admin', 'status' => 'approved']);
        $department = $this->createDepartment();
        $semester = $this->createSemester($department);
        $student = $this->createUser([
            'status' => 'approved',
            'department_id' => new ObjectId($department->id),
            'semester_id' => new ObjectId($semester->id),
        ]);

        $this->actAs($admin)
            ->getJson("/api/admin/users/{$student->id}/id-card")
            ->assertStatus(404)
            ->assertJsonPath('message', 'The ID card is not available.');

        $student->forceFill([
            'id_card_public_id' => 'id-cards/private-missing',
            'id_card_mime' => 'image/png',
            'id_card_storage' => 'cloudinary',
        ])->save();

        $this->storage->failFetches = true;

        $this->actAs($admin)
            ->getJson("/api/admin/users/{$student->id}/id-card")
            ->assertStatus(500)
            ->assertJsonPath('message', 'The ID card could not be retrieved.');

        $this->assertSame(0, AuditLog::where('action', 'id_card_viewed')->count());
    }

    public function test_audit_logs_cannot_be_updated_or_deleted_through_the_model(): void
    {
        $admin = $this->createUser(['role' => 'super_admin', 'status' => 'approved']);
        $student = $this->createUser(['status' => 'pending']);

        $log = AuditLog::create([
            'actor_id' => new ObjectId($admin->id),
            'actor_role' => 'super_admin',
            'action' => 'user_approved',
            'target_type' => 'user',
            'target_id' => new ObjectId($student->id),
            'before' => ['status' => 'pending'],
            'after' => ['status' => 'approved'],
            'ip_address' => '127.0.0.1',
            'user_agent' => 'Admin Test',
        ]);

        $this->assertTrue($log->exists);
        $this->assertNotNull($log->created_at);
        $this->assertNull($log->updated_at);

        $this->assertThrowsRuntime(fn () => $log->update(['action' => 'tampered']));
        $this->assertThrowsRuntime(fn () => $log->delete());
        $this->assertThrowsRuntime(fn () => $log->forceDelete());

        $log->action = 'tampered';

        $this->assertThrowsRuntime(fn () => $log->save());

        $log->refresh();

        $this->assertSame('user_approved', $log->action);
    }

    public function test_invalid_or_non_student_ids_return_404(): void
    {
        $admin = $this->createUser(['role' => 'super_admin', 'status' => 'approved']);
        $moderator = $this->createUser(['role' => 'moderator', 'status' => 'approved']);
        $invalidId = 'not-an-object-id';
        $reason = 'A valid reason.';

        $this->actAs($admin);

        $this->getJson("/api/admin/registrations/{$invalidId}")->assertNotFound();
        $this->getJson("/api/admin/users/{$invalidId}/id-card")->assertNotFound();
        $this->postJson("/api/admin/users/{$invalidId}/approve")->assertNotFound();
        $this->postJson("/api/admin/users/{$invalidId}/reject", ['reason' => $reason])->assertNotFound();
        $this->postJson("/api/admin/users/{$invalidId}/suspend", ['reason' => $reason])->assertNotFound();
        $this->postJson("/api/admin/users/{$invalidId}/reactivate")->assertNotFound();

        $this->getJson("/api/admin/registrations/{$moderator->id}")->assertNotFound();
        $this->getJson("/api/admin/users/{$moderator->id}/id-card")->assertNotFound();
        $this->postJson("/api/admin/users/{$moderator->id}/approve")->assertNotFound();
        $this->postJson("/api/admin/users/{$moderator->id}/reject", ['reason' => $reason])->assertNotFound();
        $this->postJson("/api/admin/users/{$moderator->id}/suspend", ['reason' => $reason])->assertNotFound();
        $this->postJson("/api/admin/users/{$moderator->id}/reactivate")->assertNotFound();
    }

    /**
     * @return array<int, array{0: string, 1: string, 2: array<string, mixed>}>
     */
    private function adminEndpoints(?string $id = null): array
    {
        $id ??= str_repeat('a', 24);
        $reason = ['reason' => 'A valid reason.'];

        return [
            ['GET', '/api/admin/registrations', []],
            ['GET', "/api/admin/registrations/{$id}", []],
            ['GET', "/api/admin/users/{$id}/id-card", []],
            ['POST', "/api/admin/users/{$id}/approve", []],
            ['POST', "/api/admin/users/{$id}/reject", $reason],
            ['POST', "/api/admin/users/{$id}/suspend", $reason],
            ['POST', "/api/admin/users/{$id}/reactivate", []],
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function callEndpoint(string $method, string $uri, array $payload): TestResponse
    {
        return $method === 'GET'
            ? $this->getJson($uri)
            : $this->postJson($uri, $payload);
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    private function createUser(array $attributes = []): User
    {
        $password = $attributes['password'] ?? 'password123';
        $role = $attributes['role'] ?? 'student';
        $status = $attributes['status'] ?? 'approved';

        unset($attributes['password'], $attributes['role'], $attributes['status']);

        $user = new User;
        $user->fill(array_merge([
            'name' => 'Admin Test User',
            'email' => 'admin-test-'.Str::lower(Str::random(16)).'@example.com',
            'enrollment_number' => 'ADM-'.Str::upper(Str::random(10)),
        ], $attributes));
        $user->password = $password;
        $user->forceFill([
            'role' => $role,
            'status' => $status,
        ]);
        $user->save();

        return $user;
    }

    private function createStudentWithCard(Department $department, Semester $semester, string $status): User
    {
        $bytes = base64_decode(self::PNG);
        $publicId = 'id-cards/private-'.Str::lower(Str::random(20));

        $this->storage->put($publicId, $bytes, 'image/png');

        $student = $this->createUser([
            'status' => $status,
            'department_id' => new ObjectId($department->id),
            'semester_id' => new ObjectId($semester->id),
        ]);

        $student->forceFill([
            'id_card_public_id' => $publicId,
            'id_card_storage' => 'cloudinary',
            'id_card_mime' => 'image/png',
            'id_card_size' => strlen($bytes),
            'id_card_hash' => hash('sha256', $bytes),
            'id_card_uploaded_at' => now(),
        ])->save();

        return $student;
    }

    private function createDepartment(): Department
    {
        return Department::create([
            'code' => 'ADMINTEST-'.Str::upper(Str::random(8)),
            'name' => 'Admin Test Department',
            'is_active' => true,
            'sort_order' => 10,
        ]);
    }

    private function createSemester(Department $department): Semester
    {
        return Semester::create([
            'department_id' => new ObjectId($department->id),
            'number' => 1,
            'label' => 'Admin Test Semester',
            'is_active' => true,
            'sort_order' => 1,
        ]);
    }

    private function actAs(User $user): self
    {
        auth()->forgetGuards();
        $this->app['session']->flush();

        $this->withUnencryptedCookie(config('session.cookie'), Str::random(40));
        $this->actingAs($user);

        return $this;
    }

    private function login(User $user): string
    {
        $response = $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'password123',
        ]);

        $response->assertOk();

        $cookie = $response->getCookie(config('session.cookie'), false);

        $this->assertNotNull($cookie);

        $this->withUnencryptedCookie(config('session.cookie'), $cookie->getValue());

        auth()->forgetGuards();

        return $cookie->getValue();
    }

    private function assertThrowsRuntime(callable $callback): void
    {
        try {
            $callback();
        } catch (RuntimeException) {
            $this->addToAssertionCount(1);

            return;
        }

        $this->fail('Expected a RuntimeException to be thrown.');
    }

    private function cleanupTestData(): void
    {
        DB::connection('mongodb')->table('notifications')->delete();
        DB::connection('mongodb')->table('audit_logs')->delete();

        User::where('email', 'like', 'admin-test-%')->delete();
        Semester::where('label', 'like', 'Admin Test%')->delete();
        Department::where('code', 'like', 'ADMINTEST%')->delete();
    }
}
