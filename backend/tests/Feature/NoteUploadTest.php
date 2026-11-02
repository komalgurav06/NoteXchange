<?php

namespace Tests\Feature;

use App\Models\Note;
use Illuminate\Http\UploadedFile;
use Tests\Support\InteractsWithNotes;
use Tests\TestCase;

class NoteUploadTest extends TestCase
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

    public function test_upload_derives_department_and_semester_from_the_subject_and_ignores_protected_fields(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $otherDepartment = $this->createNoteDepartment();
        $otherSemester = $this->createNoteSemester($otherDepartment);
        $uploader = $this->createNoteUser();
        $otherUser = $this->createNoteUser();

        $payload = $this->notePayload($subject, self::pdfBytes('Upload'), [
            'title' => 'NTEST Database Normalization',
            'status' => 'hidden',
            'uploader_id' => (string) $otherUser->id,
            'department_id' => (string) $otherDepartment->id,
            'semester_id' => (string) $otherSemester->id,
            'download_count' => 999,
            'view_count' => 999,
            'rating_average' => 5.0,
            'duplicate_status' => 'confirmed',
            'duplicate_of_id' => (string) $otherUser->id,
            'file_path' => 'evil/path.pdf',
            'file_hash' => 'evil',
            'subject_name' => 'Evil Subject',
            'uploader_name' => 'Evil Uploader',
        ]);

        $response = $this->actAsNoteUser($uploader)
            ->post('/api/notes', $payload, ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonPath('data.title', 'NTEST Database Normalization')
            ->assertJsonPath('data.status', 'published')
            ->assertJsonPath('data.department.id', (string) $department->id)
            ->assertJsonPath('data.semester.id', (string) $semester->id)
            ->assertJsonPath('data.subject.id', (string) $subject->id)
            ->assertJsonPath('data.uploader.id', (string) $uploader->id)
            ->assertJsonPath('data.download_count', 0)
            ->assertJsonPath('data.page_count', null);

        $this->assertNoForbiddenNoteFields($response->getContent());

        $note = Note::first();

        $this->assertNotNull($note);
        $this->assertSame((string) $department->id, (string) $note->department_id);
        $this->assertSame((string) $semester->id, (string) $note->semester_id);
        $this->assertSame((string) $subject->id, (string) $note->subject_id);
        $this->assertSame((string) $uploader->id, (string) $note->uploader_id);
        $this->assertSame('published', $note->status);
        $this->assertSame('none', $note->duplicate_status);
        $this->assertNull($note->duplicate_of_id);
        $this->assertSame(0, $note->download_count);
        $this->assertSame(0, $note->view_count);
        $this->assertSame(0.0, $note->rating_average);
        $this->assertSame(['database', 'unit-1'], $note->tags);
        $this->assertSame('local', $note->file_disk);
        $this->assertSame($this->noteStorage->uploads[0], $note->file_path);
        $this->assertStringNotContainsString('evil', (string) $note->file_path);
        $this->assertSame(hash('sha256', self::pdfBytes('Upload')), $note->file_hash);
        $this->assertNull($note->page_count);
    }

    public function test_a_fake_pdf_with_a_pdf_extension_is_rejected(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $user = $this->createNoteUser();

        $this->actAsNoteUser($user)
            ->post('/api/notes', $this->notePayload($subject, self::pdfBytes(), [
                'file' => UploadedFile::fake()->create('fake.pdf', 10, 'application/pdf'),
            ]), ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('file');

        $this->assertSame([], $this->noteStorage->uploads);
        $this->assertSame(0, Note::count());
    }

    public function test_non_pdf_and_oversized_files_are_rejected(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $user = $this->createNoteUser();

        $this->actAsNoteUser($user)
            ->post('/api/notes', $this->notePayload($subject, 'not a pdf at all', [
                'file' => UploadedFile::fake()->createWithContent('notes.txt', 'not a pdf at all'),
            ]), ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('file');

        $this->actAsNoteUser($user)
            ->post('/api/notes', $this->notePayload($subject, self::pdfBytes(), [
                'file' => UploadedFile::fake()->create('large.pdf', 15361, 'application/pdf'),
            ]), ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('file');

        $this->assertSame([], $this->noteStorage->uploads);
        $this->assertSame(0, Note::count());
    }

    public function test_upload_requires_an_active_subject(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $inactiveSubject = $this->createNoteSubject($department, $semester, false);
        $user = $this->createNoteUser();

        $this->actAsNoteUser($user)
            ->post('/api/notes', $this->notePayload($inactiveSubject, self::pdfBytes()), ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('subject_id');

        $this->assertSame([], $this->noteStorage->uploads);
    }

    public function test_guests_and_suspended_users_cannot_upload(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $suspended = $this->createNoteUser('student', 'suspended');

        $this->post('/api/notes', $this->notePayload($subject, self::pdfBytes()), ['Accept' => 'application/json'])
            ->assertUnauthorized();

        $this->actAsNoteUser($suspended)
            ->post('/api/notes', $this->notePayload($subject, self::pdfBytes()), ['Accept' => 'application/json'])
            ->assertForbidden();
    }

    public function test_a_storage_failure_does_not_create_a_note(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $user = $this->createNoteUser();

        $this->noteStorage->failUploads = true;

        $this->actAsNoteUser($user)
            ->post('/api/notes', $this->notePayload($subject, self::pdfBytes()), ['Accept' => 'application/json'])
            ->assertStatus(500);

        $this->assertSame(0, Note::count());
    }

    public function test_a_database_failure_after_storage_deletes_the_stored_file(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $user = $this->createNoteUser();

        Note::creating(function (): void {
            throw new \RuntimeException('Forced save failure.');
        });

        $this->actAsNoteUser($user)
            ->post('/api/notes', $this->notePayload($subject, self::pdfBytes()), ['Accept' => 'application/json'])
            ->assertStatus(500);

        $this->assertCount(1, $this->noteStorage->uploads);
        $this->assertSame($this->noteStorage->uploads, $this->noteStorage->deletions);
        $this->assertSame(0, Note::count());
    }
}
