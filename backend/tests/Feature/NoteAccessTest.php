<?php

namespace Tests\Feature;

use App\Models\Note;
use Tests\Support\InteractsWithNotes;
use Tests\TestCase;

class NoteAccessTest extends TestCase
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

    public function test_the_file_endpoint_streams_pdf_bytes_with_safe_headers_and_rejects_guests(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $owner = $this->createNoteUser();
        $viewer = $this->createNoteUser();
        $bytes = self::pdfBytes('File endpoint');

        $note = $this->createNoteRecord($owner, $subject, [
            'title' => 'NTEST "Quoted" / File Title',
            'bytes' => $bytes,
        ]);

        $response = $this->actAsNoteUser($viewer)
            ->get('/api/notes/'.$note->id.'/file')
            ->assertOk();

        $response->assertHeader('Content-Type', 'application/pdf')
            ->assertHeader('X-Content-Type-Options', 'nosniff');

        $cacheControl = (string) $response->headers->get('Cache-Control');

        $this->assertStringContainsString('private', $cacheControl);
        $this->assertStringContainsString('no-store', $cacheControl);

        $this->assertStringStartsWith('inline; filename="ntest-quoted-file-title.pdf"', (string) $response->headers->get('Content-Disposition'));
        $this->assertSame($bytes, $response->getContent());

        auth()->forgetGuards();
        $this->app['session']->flush();

        $this->getJson('/api/notes/'.$note->id.'/file')->assertUnauthorized();
    }

    public function test_download_returns_an_attachment_and_increments_the_counter(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $owner = $this->createNoteUser();
        $viewer = $this->createNoteUser();
        $bytes = self::pdfBytes('Download');

        $note = $this->createNoteRecord($owner, $subject, [
            'title' => 'NTEST Download File',
            'bytes' => $bytes,
        ]);

        $response = $this->actAsNoteUser($viewer)
            ->get('/api/notes/'.$note->id.'/download')
            ->assertOk();

        $this->assertStringStartsWith('attachment; filename="ntest-download-file.pdf"', (string) $response->headers->get('Content-Disposition'));
        $this->assertSame($bytes, $response->getContent());
        $this->assertSame(1, (int) Note::whereKey($note->getKey())->first()->download_count);
    }

    public function test_hidden_files_are_only_available_to_the_owner_and_super_admins(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $owner = $this->createNoteUser();
        $other = $this->createNoteUser();
        $admin = $this->createNoteUser('super_admin');

        $hidden = $this->createNoteRecord($owner, $subject, [
            'title' => 'NTEST Hidden File',
            'status' => 'hidden',
        ]);

        $this->actAsNoteUser($other)->getJson('/api/notes/'.$hidden->id.'/file')->assertNotFound();
        $this->actAsNoteUser($owner)->getJson('/api/notes/'.$hidden->id.'/file')->assertOk();
        $this->actAsNoteUser($admin)->getJson('/api/notes/'.$hidden->id.'/file')->assertOk();

        $this->noteStorage->failReads = true;

        $this->actAsNoteUser($owner)
            ->getJson('/api/notes/'.$hidden->id.'/file')
            ->assertNotFound();
    }

    public function test_only_the_owner_can_patch_a_note_and_protected_fields_are_ignored(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $otherSubject = $this->createNoteSubject($department, $semester);
        $owner = $this->createNoteUser();
        $other = $this->createNoteUser();
        $admin = $this->createNoteUser('super_admin');

        $note = $this->createNoteRecord($owner, $subject, [
            'title' => 'NTEST Before Patch',
            'material_type' => 'general_notes',
            'tags' => ['old'],
        ]);

        $this->actAsNoteUser($other)
            ->patchJson('/api/notes/'.$note->id, ['title' => 'NTEST Hacked'])
            ->assertForbidden();

        $this->actAsNoteUser($admin)
            ->patchJson('/api/notes/'.$note->id, ['title' => 'NTEST Admin Edit'])
            ->assertForbidden();

        $this->actAsNoteUser($owner)
            ->patchJson('/api/notes/'.$note->id, [
                'title' => 'NTEST After Patch',
                'description' => 'Updated description.',
                'tags' => ['New Tag', 'SECOND'],
                'professor_name' => 'Prof. Updated',
                'academic_year' => '2026-27',
                'material_type' => 'end_sem',
                'subject_id' => (string) $otherSubject->id,
                'status' => 'hidden',
                'uploader_id' => (string) $other->id,
                'download_count' => 999,
                'duplicate_status' => 'confirmed',
                'file_path' => 'evil.pdf',
            ])
            ->assertOk()
            ->assertJsonPath('data.title', 'NTEST After Patch')
            ->assertJsonPath('data.tags', ['new tag', 'second'])
            ->assertJsonPath('data.material_type', 'end_sem')
            ->assertJsonPath('data.subject.id', (string) $subject->id)
            ->assertJsonPath('data.status', 'published')
            ->assertJsonPath('data.uploader.id', (string) $owner->id);

        $note->refresh();

        $this->assertSame('NTEST After Patch', $note->title);
        $this->assertSame(['new tag', 'second'], $note->tags);
        $this->assertSame((string) $subject->id, (string) $note->subject_id);
        $this->assertSame('published', $note->status);
        $this->assertSame((string) $owner->id, (string) $note->uploader_id);
        $this->assertSame(0, $note->download_count);
        $this->assertSame('none', $note->duplicate_status);
        $this->assertStringStartsWith('notes/fake-', $note->file_path);
    }

    public function test_delete_requires_owner_or_super_admin_and_suspended_users_are_blocked(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $owner = $this->createNoteUser();
        $other = $this->createNoteUser();
        $admin = $this->createNoteUser('super_admin');
        $suspended = $this->createNoteUser('student', 'suspended');

        $otherNote = $this->createNoteRecord($owner, $subject);
        $ownerNote = $this->createNoteRecord($owner, $subject);
        $adminNote = $this->createNoteRecord($owner, $subject);

        $this->actAsNoteUser($other)
            ->deleteJson('/api/notes/'.$otherNote->id)
            ->assertForbidden();

        $this->actAsNoteUser($suspended)
            ->deleteJson('/api/notes/'.$otherNote->id)
            ->assertForbidden();

        $this->actAsNoteUser($owner)
            ->deleteJson('/api/notes/'.$ownerNote->id)
            ->assertNoContent();

        $this->actAsNoteUser($admin)
            ->deleteJson('/api/notes/'.$adminNote->id)
            ->assertNoContent();

        $this->assertSame('deleted', Note::whereKey($ownerNote->getKey())->first()->status);
        $this->assertSame('deleted', Note::whereKey($adminNote->getKey())->first()->status);
    }

    public function test_invalid_or_missing_note_ids_return_404(): void
    {
        $user = $this->createNoteUser();
        $missing = str_repeat('a', 24);

        $this->actAsNoteUser($user)->getJson('/api/notes/not-an-object-id')->assertNotFound();
        $this->actAsNoteUser($user)->getJson('/api/notes/'.$missing)->assertNotFound();
        $this->actAsNoteUser($user)->patchJson('/api/notes/'.$missing, ['title' => 'NTEST Missing'])->assertNotFound();
        $this->actAsNoteUser($user)->deleteJson('/api/notes/'.$missing)->assertNotFound();
        $this->actAsNoteUser($user)->getJson('/api/notes/'.$missing.'/file')->assertNotFound();
        $this->actAsNoteUser($user)->getJson('/api/notes/'.$missing.'/download')->assertNotFound();
    }

    public function test_my_notes_lists_the_current_users_notes_except_deleted_ones(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $owner = $this->createNoteUser();
        $other = $this->createNoteUser();

        $published = $this->createNoteRecord($owner, $subject, ['title' => 'NTEST Mine Published']);
        $hidden = $this->createNoteRecord($owner, $subject, ['title' => 'NTEST Mine Hidden', 'status' => 'hidden']);
        $deleted = $this->createNoteRecord($owner, $subject, ['title' => 'NTEST Mine Deleted', 'status' => 'deleted']);
        $this->createNoteRecord($other, $subject, ['title' => 'NTEST Someone Else']);

        $response = $this->actAsNoteUser($owner)
            ->getJson('/api/my/notes')
            ->assertOk();

        $ids = collect($response->json('data'))->pluck('id')->all();

        $this->assertEqualsCanonicalizing([(string) $published->id, (string) $hidden->id], $ids);
        $this->assertNotContains((string) $deleted->id, $ids);
        $this->assertSame(2, $response->json('meta.total'));
        $this->assertNoForbiddenNoteFields($response->getContent());
    }
}
