<?php

namespace Tests\Feature;

use App\Models\Department;
use App\Models\Semester;
use App\Models\User;
use App\Services\IdCardStorage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use MongoDB\BSON\ObjectId;
use RuntimeException;
use Tests\Support\FakeIdCardStorage;
use Tests\TestCase;

class RegistrationTest extends TestCase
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
    }

    protected function tearDown(): void
    {
        $this->cleanupTestData();

        parent::tearDown();
    }

    public function test_student_can_register_with_a_private_id_card(): void
    {
        $department = $this->createDepartment();
        $semester = $this->createSemester($department);

        $payload = $this->payload($department, $semester);

        $this->post('/api/register', $payload, ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonPath('message', 'Registration submitted. Your account is pending approval.')
            ->assertJsonMissingPath('user');

        $this->assertCount(1, $this->storage->uploads);

        $user = User::where('email', $payload['email'])->first();

        $this->assertNotNull($user);
        $this->assertSame('student', $user->role);
        $this->assertSame('pending', $user->status);
        $this->assertSame(0, $user->points_total);
        $this->assertSame(strtoupper($payload['enrollment_number']), $user->enrollment_number);
        $this->assertSame((string) $department->id, (string) $user->department_id);
        $this->assertSame((string) $semester->id, (string) $user->semester_id);
        $this->assertTrue(Hash::check($payload['password'], $user->password));
        $this->assertSame($this->storage->uploads[0], $user->id_card_public_id);
        $this->assertSame('cloudinary', $user->id_card_storage);
        $this->assertSame('image/png', $user->id_card_mime);
        $this->assertSame(strlen(base64_decode(self::PNG)), $user->id_card_size);
        $this->assertSame(hash('sha256', base64_decode(self::PNG)), $user->id_card_hash);
        $this->assertNotNull($user->id_card_uploaded_at);
        $this->assertNull($user->last_login_at);
    }

    public function test_registration_ignores_protected_fields(): void
    {
        $department = $this->createDepartment();
        $semester = $this->createSemester($department);

        $payload = $this->payload($department, $semester, [
            'role' => 'super_admin',
            'status' => 'approved',
            'points_total' => 9999,
        ]);

        $this->post('/api/register', $payload, ['Accept' => 'application/json'])
            ->assertCreated();

        $user = User::where('email', $payload['email'])->first();

        $this->assertNotNull($user);
        $this->assertSame('student', $user->role);
        $this->assertSame('pending', $user->status);
        $this->assertSame(0, $user->points_total);
    }

    public function test_email_and_enrollment_number_are_unique_case_insensitively(): void
    {
        $department = $this->createDepartment();
        $semester = $this->createSemester($department);

        $existing = new User;
        $existing->fill([
            'name' => 'Registration Test Existing',
            'email' => 'reg-test-existing@example.com',
            'password' => 'long-password-123',
            'enrollment_number' => 'REG-EXISTING-1',
        ]);
        $existing->save();

        $this->post('/api/register', $this->payload($department, $semester, [
            'email' => 'REG-TEST-EXISTING@example.com',
        ]), ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('email');

        $this->post('/api/register', $this->payload($department, $semester, [
            'email' => 'reg-test-new@example.com',
            'enrollment_number' => 'reg-existing-1',
        ]), ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('enrollment_number');

        $this->assertSame([], $this->storage->uploads);
    }

    public function test_registration_requires_active_matching_department_and_semester(): void
    {
        $inactiveDepartment = $this->createDepartment(false);
        $inactiveDepartmentSemester = $this->createSemester($inactiveDepartment);

        $this->post('/api/register', $this->payload($inactiveDepartment, $inactiveDepartmentSemester), [
            'Accept' => 'application/json',
        ])->assertStatus(422)->assertJsonValidationErrors('department_id');

        $department = $this->createDepartment();
        $otherDepartment = $this->createDepartment();
        $otherSemester = $this->createSemester($otherDepartment);

        $this->post('/api/register', $this->payload($department, $otherSemester), [
            'Accept' => 'application/json',
        ])->assertStatus(422)->assertJsonValidationErrors('semester_id');

        $semester = $this->createSemester($department);
        $semester->forceFill(['is_active' => false])->save();

        $this->post('/api/register', $this->payload($department, $semester), [
            'Accept' => 'application/json',
        ])->assertStatus(422)->assertJsonValidationErrors('semester_id');

        $this->post('/api/register', $this->payload($department, $semester, [
            'department_id' => 'not-an-object-id',
        ]), ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('department_id');

        $this->assertSame([], $this->storage->uploads);
    }

    public function test_registration_rejects_invalid_id_card_files(): void
    {
        $department = $this->createDepartment();
        $semester = $this->createSemester($department);

        $this->post('/api/register', $this->payload($department, $semester, [
            'id_card' => UploadedFile::fake()->create('id-card.png', 10, 'image/png'),
        ]), ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('id_card');

        $this->post('/api/register', $this->payload($department, $semester, [
            'id_card' => UploadedFile::fake()->create('id-card.txt', 10, 'text/plain'),
        ]), ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('id_card');

        $this->post('/api/register', $this->payload($department, $semester, [
            'id_card' => UploadedFile::fake()->create('id-card.png', 3073, 'image/png'),
        ]), ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('id_card');

        $this->assertSame([], $this->storage->uploads);
    }

    public function test_upload_failure_returns_a_generic_validation_error_without_creating_a_user(): void
    {
        $department = $this->createDepartment();
        $semester = $this->createSemester($department);
        $payload = $this->payload($department, $semester);

        $this->storage->failUploads = true;

        $this->post('/api/register', $payload, ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonPath('errors.id_card.0', 'The ID card could not be uploaded. Please try again.');

        $this->assertTrue(User::where('email', $payload['email'])->doesntExist());
    }

    public function test_database_failure_removes_the_uploaded_id_card(): void
    {
        $department = $this->createDepartment();
        $semester = $this->createSemester($department);
        $payload = $this->payload($department, $semester);

        User::creating(function (): void {
            throw new RuntimeException('Forced save failure.');
        });

        $this->post('/api/register', $payload, ['Accept' => 'application/json'])
            ->assertStatus(500);

        $this->assertCount(1, $this->storage->uploads);
        $this->assertSame($this->storage->uploads, $this->storage->deletions);
        $this->assertTrue(User::where('email', $payload['email'])->doesntExist());
    }

    public function test_registration_is_rate_limited_to_five_requests_per_hour_per_ip(): void
    {
        config(['services.registrations_per_hour' => 5]);

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->post('/api/register', [], ['Accept' => 'application/json'])
                ->assertStatus(422);
        }

        $this->post('/api/register', [], ['Accept' => 'application/json'])
            ->assertStatus(429);
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function payload(Department $department, Semester $semester, array $overrides = []): array
    {
        return array_merge([
            'name' => 'Registration Test User',
            'email' => 'reg-test-'.Str::lower(Str::random(12)).'@example.com',
            'enrollment_number' => 'REG-'.Str::upper(Str::random(8)),
            'password' => 'long-password-123',
            'password_confirmation' => 'long-password-123',
            'department_id' => (string) $department->id,
            'semester_id' => (string) $semester->id,
            'id_card' => UploadedFile::fake()->createWithContent('id-card.png', base64_decode(self::PNG)),
        ], $overrides);
    }

    private function createDepartment(bool $active = true): Department
    {
        return Department::create([
            'code' => 'REGTEST-'.Str::upper(Str::random(8)),
            'name' => 'Registration Test Department',
            'is_active' => $active,
            'sort_order' => 10,
        ]);
    }

    private function createSemester(Department $department, bool $active = true): Semester
    {
        return Semester::create([
            'department_id' => new ObjectId($department->id),
            'number' => 1,
            'label' => 'Registration Test Semester',
            'is_active' => $active,
            'sort_order' => 1,
        ]);
    }

    private function cleanupTestData(): void
    {
        User::where('email', 'like', 'reg-test-%')->delete();
        Semester::where('label', 'like', 'Registration Test%')->delete();
        Department::where('code', 'like', 'REGTEST%')->delete();
    }
}
