<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Semester;
use App\Models\User;
use Illuminate\Support\Str;
use MongoDB\BSON\ObjectId;
use Tests\TestCase;

class AuthTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        $this->cleanupTestData();
        $this->withHeaders(['Origin' => 'http://localhost:5173']);
    }

    protected function tearDown(): void
    {
        $this->cleanupTestData();

        parent::tearDown();
    }

    public function test_approved_user_can_log_in(): void
    {
        $user = $this->createUser(['email' => 'auth-test-approved@example.com']);

        $response = $this->postJson('/api/login', [
            'email' => 'AUTH-TEST-APPROVED@example.com',
            'password' => 'password123',
        ]);

        $response->assertOk()
            ->assertJsonPath('user.email', 'auth-test-approved@example.com')
            ->assertJsonPath('user.role', 'student')
            ->assertJsonPath('user.status', 'approved')
            ->assertJsonMissingPath('user.password');

        $this->assertAuthenticatedAs($user);

        $user->refresh();
        $this->assertNotNull($user->last_login_at);
    }

    public function test_pending_rejected_and_suspended_users_cannot_log_in(): void
    {
        $cases = [
            'pending' => 'Your account is pending approval.',
            'rejected' => 'Your account has been rejected.',
            'suspended' => 'Your account has been suspended.',
        ];

        foreach ($cases as $status => $message) {
            $user = $this->createUser([
                'email' => 'auth-test-'.$status.'@example.com',
                'status' => $status,
            ]);

            $this->postJson('/api/login', [
                'email' => $user->email,
                'password' => 'password123',
            ])->assertStatus(403)->assertJsonPath('message', $message);

            $this->assertGuest();
        }
    }

    public function test_wrong_password_or_unknown_email_fails_with_generic_message(): void
    {
        $user = $this->createUser(['email' => 'auth-test-wrong-password@example.com']);

        $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'not-the-right-password',
        ])->assertStatus(422)
            ->assertJsonPath('errors.email.0', 'Invalid credentials.');

        $this->assertGuest();

        $this->postJson('/api/login', [
            'email' => 'auth-test-missing@example.com',
            'password' => 'password123',
        ])->assertStatus(422)
            ->assertJsonPath('errors.email.0', 'Invalid credentials.');

        $this->assertGuest();
    }

    public function test_logout_invalidates_the_authenticated_session(): void
    {
        $user = $this->createUser();

        $this->login($user);

        $this->getJson('/api/me')->assertOk();

        $this->postJson('/api/logout')->assertNoContent();

        auth()->forgetGuards();

        $this->getJson('/api/me')->assertUnauthorized();
    }

    public function test_me_requires_authentication(): void
    {
        $this->getJson('/api/me')->assertUnauthorized();
    }

    public function test_me_returns_only_safe_user_fields(): void
    {
        $department = Department::create([
            'code' => 'AUTHTEST-'.Str::upper(Str::random(8)),
            'name' => 'Auth Test Department',
            'is_active' => true,
            'sort_order' => 99,
        ]);

        $semester = Semester::create([
            'department_id' => new ObjectId($department->id),
            'number' => 1,
            'label' => 'Auth Test Semester 1',
            'is_active' => true,
            'sort_order' => 1,
        ]);

        $user = $this->createUser([
            'department_id' => new ObjectId($department->id),
            'semester_id' => new ObjectId($semester->id),
        ]);

        $this->login($user);

        $response = $this->getJson('/api/me')->assertOk();

        $payload = $response->json('user');

        $this->assertEqualsCanonicalizing(
            ['id', 'name', 'email', 'role', 'status', 'department', 'semester'],
            array_keys($payload),
        );

        $this->assertSame($department->id, $payload['department']['id']);
        $this->assertSame($semester->id, $payload['semester']['id']);
    }

    public function test_role_status_and_points_total_cannot_be_mass_assigned(): void
    {
        $user = User::create([
            'name' => 'Auth Test Mass Assignment',
            'email' => 'auth-test-mass-assignment@example.com',
            'password' => 'password123',
            'role' => 'super_admin',
            'status' => 'approved',
            'points_total' => 9999,
        ]);

        $user->refresh();

        $this->assertSame('student', $user->role);
        $this->assertSame('pending', $user->status);
        $this->assertSame(0, $user->points_total);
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
            'name' => 'Auth Test User',
            'email' => 'auth-test-'.Str::lower(Str::random(16)).'@example.com',
        ], $attributes));
        $user->password = $password;
        $user->forceFill([
            'role' => $role,
            'status' => $status,
        ]);
        $user->save();

        return $user;
    }

    private function login(User $user): void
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
    }

    private function cleanupTestData(): void
    {
        User::where('email', 'like', 'auth-test-%')->delete();
        Semester::where('label', 'like', 'Auth Test%')->delete();
        Department::where('code', 'like', 'AUTHTEST%')->delete();
    }
}
