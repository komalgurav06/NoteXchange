<?php

namespace Tests\Feature;

use App\Models\Note;
use Tests\Support\InteractsWithNotes;
use Tests\TestCase;

class NoteDuplicateTest extends TestCase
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

    public function test_a_different_user_uploading_the_same_file_is_accepted_as_a_copy_of_the_oldest_original(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $firstUser = $this->createNoteUser();
        $secondUser = $this->createNoteUser();
        $thirdUser = $this->createNoteUser();
        $bytes = self::pdfBytes('Shared');

        $first = $this->actAsNoteUser($firstUser)
            ->post('/api/notes', $this->notePayload($subject, $bytes, ['title' => 'NTEST First Original']), ['Accept' => 'application/json'])
            ->assertCreated();

        $originalId = $first->json('data.id');
        $this->assertNull($first->json('data.is_copy'));

        $second = $this->actAsNoteUser($secondUser)
            ->post('/api/notes', $this->notePayload($subject, $bytes, ['title' => 'NTEST Second Copy']), ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonPath('data.is_copy', true)
            ->assertJsonPath('data.original.id', $originalId)
            ->assertJsonPath('data.original.title', 'NTEST First Original');

        $copy = Note::whereKey(new \MongoDB\BSON\ObjectId($second->json('data.id')))->first();

        $this->assertNotNull($copy);
        $this->assertSame('published', $copy->status);
        $this->assertSame('suspected', $copy->duplicate_status);
        $this->assertSame($originalId, (string) $copy->duplicate_of_id);
        $this->assertSame((string) $secondUser->id, (string) $copy->uploader_id);

        $this->actAsNoteUser($thirdUser)
            ->post('/api/notes', $this->notePayload($subject, $bytes, ['title' => 'NTEST Third Copy']), ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonPath('data.is_copy', true)
            ->assertJsonPath('data.original.id', $originalId);

        $this->assertSame(3, Note::count());
        $this->assertSame(3, count($this->noteStorage->uploads));
    }

    public function test_the_same_user_uploading_the_same_file_twice_gets_their_own_note_details(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $user = $this->createNoteUser();
        $bytes = self::pdfBytes('Same user');

        $first = $this->actAsNoteUser($user)
            ->post('/api/notes', $this->notePayload($subject, $bytes, ['title' => 'NTEST Mine']), ['Accept' => 'application/json'])
            ->assertCreated();

        $this->actAsNoteUser($user)
            ->post('/api/notes', $this->notePayload($subject, $bytes, ['title' => 'NTEST Mine Again']), ['Accept' => 'application/json'])
            ->assertStatus(409)
            ->assertJsonPath('note.id', $first->json('data.id'))
            ->assertJsonPath('note.title', 'NTEST Mine');

        $this->assertSame(1, Note::count());
        $this->assertCount(1, $this->noteStorage->uploads);
    }

    public function test_hidden_or_removed_duplicates_return_a_generic_conflict_without_details(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $owner = $this->createNoteUser();

        foreach (['hidden', 'removed'] as $status) {
            $bytes = self::pdfBytes('Blocked '.$status);

            $blocked = $this->createNoteRecord($owner, $subject, [
                'title' => 'NTEST Secret '.$status,
                'bytes' => $bytes,
                'status' => $status,
            ]);

            $response = $this->actAsNoteUser($this->createNoteUser())
                ->post('/api/notes', $this->notePayload($subject, $bytes), ['Accept' => 'application/json'])
                ->assertStatus(409)
                ->assertJsonPath('message', 'This file cannot be uploaded.');

            $this->assertStringNotContainsString((string) $blocked->id, $response->getContent());
            $this->assertStringNotContainsString('NTEST Secret', $response->getContent());
        }

        $this->assertSame([], $this->noteStorage->uploads);
    }

    public function test_a_file_deleted_by_its_owner_can_be_uploaded_again(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $user = $this->createNoteUser();
        $bytes = self::pdfBytes('Reupload');

        $first = $this->actAsNoteUser($user)
            ->post('/api/notes', $this->notePayload($subject, $bytes, ['title' => 'NTEST Reupload First']), ['Accept' => 'application/json'])
            ->assertCreated();

        $this->actAsNoteUser($user)
            ->deleteJson('/api/notes/'.$first->json('data.id'))
            ->assertNoContent();

        $this->actAsNoteUser($user)
            ->post('/api/notes', $this->notePayload($subject, $bytes, ['title' => 'NTEST Reupload Second']), ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonMissingPath('data.is_copy')
            ->assertJsonPath('data.title', 'NTEST Reupload Second');

        $this->assertSame(1, Note::where('status', 'published')->count());
        $this->assertSame(1, Note::where('status', 'deleted')->count());
    }

    public function test_a_different_file_with_the_same_subject_and_professor_is_an_original(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $firstUser = $this->createNoteUser();
        $secondUser = $this->createNoteUser();

        $this->actAsNoteUser($firstUser)
            ->post('/api/notes', $this->notePayload($subject, self::pdfBytes('Different A'), [
                'title' => 'NTEST Different A',
                'professor_name' => 'Prof. Same',
            ]), ['Accept' => 'application/json'])
            ->assertCreated();

        $this->actAsNoteUser($secondUser)
            ->post('/api/notes', $this->notePayload($subject, self::pdfBytes('Different B'), [
                'title' => 'NTEST Different B',
                'professor_name' => 'Prof. Same',
            ]), ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonMissingPath('data.is_copy');

        $this->assertSame(2, Note::where('duplicate_of_id', null)->count());
        $this->assertSame(2, Note::where('duplicate_status', 'none')->count());
    }
}
