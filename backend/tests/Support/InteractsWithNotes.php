<?php

namespace Tests\Support;

use App\Models\Department;
use App\Models\Note;
use App\Models\Semester;
use App\Models\Subject;
use App\Models\User;
use App\Services\NoteStorage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use MongoDB\BSON\ObjectId;

trait InteractsWithNotes
{
    protected FakeNoteStorage $noteStorage;

    protected function setUpNoteEnvironment(): void
    {
        $this->cleanupNoteTestData();

        $this->noteStorage = new FakeNoteStorage;
        $this->app->instance(NoteStorage::class, $this->noteStorage);

        $this->withHeaders(['Origin' => 'http://localhost:5173']);
        $this->withCredentials();
    }

    protected function tearDownNoteEnvironment(): void
    {
        $this->cleanupNoteTestData();
    }

    protected static function pdfBytes(string $marker = 'Sample'): string
    {
        return "%PDF-1.4\n".
            "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n".
            "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n".
            "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R >>\nendobj\n".
            "4 0 obj\n<< /Length 44 >>\nstream\nBT /F1 12 Tf 20 100 Td (".$marker.") Tj ET\nendstream\nendobj\n".
            "trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n0\n%%EOF\n";
    }

    protected function createNoteUser(string $role = 'student', string $status = 'approved', ?Department $department = null, ?Semester $semester = null): User
    {
        $user = new User;
        $user->fill([
            'name' => 'Note Test '.Str::upper(Str::random(6)),
            'email' => 'note-test-'.Str::lower(Str::random(16)).'@example.com',
            'enrollment_number' => 'NTEST-'.Str::upper(Str::random(10)),
        ]);
        $user->password = 'password123';

        $attributes = [
            'role' => $role,
            'status' => $status,
        ];

        if ($department !== null) {
            $attributes['department_id'] = new ObjectId((string) $department->id);
        }

        if ($semester !== null) {
            $attributes['semester_id'] = new ObjectId((string) $semester->id);
        }

        $user->forceFill($attributes);
        $user->save();

        return $user;
    }

    protected function createNoteDepartment(): Department
    {
        return Department::create([
            'code' => 'NTEST-'.Str::upper(Str::random(8)),
            'name' => 'Note Test Department',
            'is_active' => true,
            'sort_order' => 10,
        ]);
    }

    protected function createNoteSemester(Department $department, int $number = 1): Semester
    {
        return Semester::create([
            'department_id' => new ObjectId((string) $department->id),
            'number' => $number,
            'label' => 'Note Test Semester',
            'is_active' => true,
            'sort_order' => $number,
        ]);
    }

    protected function createNoteSubject(Department $department, Semester $semester, bool $active = true): Subject
    {
        return Subject::create([
            'department_id' => new ObjectId((string) $department->id),
            'semester_id' => new ObjectId((string) $semester->id),
            'code' => 'NTEST-'.Str::upper(Str::random(8)),
            'name' => 'Note Test Subject '.Str::upper(Str::random(4)),
            'description' => 'Note test subject.',
            'is_active' => $active,
        ]);
    }

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    protected function notePayload(Subject $subject, string $bytes, array $overrides = []): array
    {
        return array_merge([
            'title' => 'NTEST Note '.Str::upper(Str::random(6)),
            'description' => 'A note created by the automated tests.',
            'subject_id' => (string) $subject->id,
            'material_type' => 'mid_sem',
            'tags' => ['Database', 'Unit-1'],
            'professor_name' => 'Prof. Note Test',
            'academic_year' => '2025-26',
            'file' => UploadedFile::fake()->createWithContent('notes.pdf', $bytes),
        ], $overrides);
    }

    /**
     * @param  array<string, mixed>  $overrides
     */
    protected function createNoteRecord(User $uploader, Subject $subject, array $overrides = []): Note
    {
        $bytes = $overrides['bytes'] ?? self::pdfBytes('Stored');
        unset($overrides['bytes']);

        $filePath = $overrides['file_path'] ?? 'notes/fake-seed-'.Str::lower(Str::random(40)).'.pdf';
        $createdAt = $overrides['created_at'] ?? now();

        $note = new Note;
        $note->fill([
            'title' => $overrides['title'] ?? 'NTEST Note '.Str::upper(Str::random(6)),
            'description' => $overrides['description'] ?? 'Stored note for tests.',
            'subject_id' => $overrides['subject_id'] ?? new ObjectId((string) $subject->id),
            'material_type' => $overrides['material_type'] ?? 'general_notes',
            'tags' => $overrides['tags'] ?? ['test'],
            'professor_name' => $overrides['professor_name'] ?? 'Prof. Note Test',
            'academic_year' => $overrides['academic_year'] ?? '2025-26',
        ]);

        $note->forceFill(array_merge([
            'department_id' => new ObjectId((string) $subject->department_id),
            'semester_id' => new ObjectId((string) $subject->semester_id),
            'uploader_id' => new ObjectId((string) $uploader->id),
            'file_disk' => 'local',
            'file_path' => $filePath,
            'file_hash' => hash('sha256', $bytes),
            'file_size' => strlen($bytes),
            'page_count' => null,
            'mime_type' => 'application/pdf',
            'original_filename' => 'stored.pdf',
            'status' => 'published',
            'duplicate_status' => 'none',
            'duplicate_of_id' => null,
            'version_of_id' => null,
            'version_number' => null,
            'download_count' => 0,
            'view_count' => 0,
            'comment_count' => 0,
            'rating_count' => 0,
            'rating_sum' => 0,
            'report_count' => 0,
            'rating_average' => 0.0,
            'subject_name' => $subject->name,
            'uploader_name' => $uploader->name,
            'published_at' => $createdAt,
            'created_at' => $createdAt,
            'updated_at' => $createdAt,
        ], $overrides));

        $note->save();
        $this->noteStorage->put((string) $note->file_path, $bytes);

        return $note;
    }

    protected function actAsNoteUser(User $user): self
    {
        auth()->forgetGuards();
        $this->app['session']->flush();

        $this->withUnencryptedCookie(config('session.cookie'), Str::random(40));
        $this->actingAs($user);

        return $this;
    }

    protected function cleanupNoteTestData(): void
    {
        DB::connection('mongodb')->table('ratings')->delete();
        DB::connection('mongodb')->table('comments')->delete();
        Note::where('file_path', 'like', 'notes/fake-%')->delete();

        DB::connection('mongodb')->table('notifications')->delete();
        DB::connection('mongodb')->table('audit_logs')->delete();

        Subject::where('code', 'like', 'NTEST%')->delete();
        Subject::where('code', 'like', 'SUGG-%')->delete();
        User::where('email', 'like', 'note-test-%')->delete();
        Semester::where('label', 'like', 'Note Test%')->delete();
        Department::where('code', 'like', 'NTEST%')->delete();
    }

    protected function assertNoForbiddenNoteFields(string $content): void
    {
        foreach ([
            'file_path',
            'file_hash',
            'file_disk',
            'original_filename',
            'subject_name',
            'uploader_name',
            'note-test-',
            '@example.com',
        ] as $forbidden) {
            $this->assertStringNotContainsString($forbidden, $content);
        }
    }
}
