<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Note;
use MongoDB\BSON\ObjectId;
use Tests\Support\InteractsWithNotes;
use Tests\TestCase;

class NoteDeletionTest extends TestCase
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

    public function test_the_owner_deleting_an_original_promotes_the_oldest_remaining_copy(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $owner = $this->createNoteUser();
        $other = $this->createNoteUser();
        $bytes = self::pdfBytes('Promotion');

        $original = $this->createNoteRecord($owner, $subject, [
            'title' => 'NTEST Promote Original',
            'bytes' => $bytes,
        ]);
        $oldestCopy = $this->createNoteRecord($other, $subject, [
            'title' => 'NTEST Promote Oldest Copy',
            'bytes' => $bytes,
            'duplicate_of_id' => new ObjectId((string) $original->id),
            'duplicate_status' => 'suspected',
            'created_at' => now()->subMinutes(20),
        ]);
        $newerCopy = $this->createNoteRecord($other, $subject, [
            'title' => 'NTEST Promote Newer Copy',
            'bytes' => $bytes,
            'duplicate_of_id' => new ObjectId((string) $original->id),
            'duplicate_status' => 'suspected',
            'created_at' => now()->subMinutes(10),
        ]);

        $this->actAsNoteUser($owner)
            ->deleteJson('/api/notes/'.$original->id)
            ->assertNoContent();

        $original->refresh();
        $oldestCopy->refresh();
        $newerCopy->refresh();

        $this->assertSame('deleted', $original->status);
        $this->assertNull($oldestCopy->duplicate_of_id);
        $this->assertSame('none', $oldestCopy->duplicate_status);
        $this->assertSame('published', $oldestCopy->status);
        $this->assertSame((string) $oldestCopy->id, (string) $newerCopy->duplicate_of_id);
        $this->assertContains((string) $original->file_path, $this->noteStorage->deletions);
        $this->assertSame(0, AuditLog::where('action', 'note_deleted')->count());
    }

    public function test_a_super_admin_deleting_an_original_removes_all_copies_and_writes_audit_entries(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $owner = $this->createNoteUser();
        $other = $this->createNoteUser();
        $admin = $this->createNoteUser('super_admin');
        $bytes = self::pdfBytes('Admin removal');

        $original = $this->createNoteRecord($owner, $subject, [
            'title' => 'NTEST Admin Original',
            'bytes' => $bytes,
        ]);
        $firstCopy = $this->createNoteRecord($other, $subject, [
            'title' => 'NTEST Admin Copy One',
            'bytes' => $bytes,
            'duplicate_of_id' => new ObjectId((string) $original->id),
            'duplicate_status' => 'suspected',
        ]);
        $secondCopy = $this->createNoteRecord($other, $subject, [
            'title' => 'NTEST Admin Copy Two',
            'bytes' => $bytes,
            'duplicate_of_id' => new ObjectId((string) $original->id),
            'duplicate_status' => 'suspected',
        ]);

        $this->actAsNoteUser($admin)
            ->deleteJson('/api/notes/'.$original->id)
            ->assertNoContent();

        $original->refresh();
        $firstCopy->refresh();
        $secondCopy->refresh();

        $this->assertSame('deleted', $original->status);
        $this->assertSame('removed', $firstCopy->status);
        $this->assertSame('removed', $secondCopy->status);
        $this->assertNotNull($firstCopy->removed_at);
        $this->assertSame((string) $admin->id, (string) $firstCopy->removed_by);

        $this->assertContains((string) $original->file_path, $this->noteStorage->deletions);
        $this->assertContains((string) $firstCopy->file_path, $this->noteStorage->deletions);
        $this->assertContains((string) $secondCopy->file_path, $this->noteStorage->deletions);

        $this->assertSame(3, AuditLog::where('action', 'note_deleted')->count());
        $this->assertSame(1, AuditLog::where('action', 'note_deleted')->where('target_id', new ObjectId((string) $original->id))->count());
        $this->assertSame(1, AuditLog::where('action', 'note_deleted')->where('target_id', new ObjectId((string) $firstCopy->id))->count());
        $this->assertSame(1, AuditLog::where('action', 'note_deleted')->where('target_id', new ObjectId((string) $secondCopy->id))->count());
    }

    public function test_an_admin_deleting_a_copy_does_not_remove_the_original(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $owner = $this->createNoteUser();
        $other = $this->createNoteUser();
        $admin = $this->createNoteUser('super_admin');
        $bytes = self::pdfBytes('Admin copy deletion');

        $original = $this->createNoteRecord($owner, $subject, [
            'title' => 'NTEST Keep Original',
            'bytes' => $bytes,
        ]);
        $copy = $this->createNoteRecord($other, $subject, [
            'title' => 'NTEST Remove Copy',
            'bytes' => $bytes,
            'duplicate_of_id' => new ObjectId((string) $original->id),
            'duplicate_status' => 'suspected',
        ]);

        $this->actAsNoteUser($admin)
            ->deleteJson('/api/notes/'.$copy->id)
            ->assertNoContent();

        $original->refresh();
        $copy->refresh();

        $this->assertSame('published', $original->status);
        $this->assertSame('deleted', $copy->status);
        $this->assertSame(1, AuditLog::where('action', 'note_deleted')->count());
    }
}
