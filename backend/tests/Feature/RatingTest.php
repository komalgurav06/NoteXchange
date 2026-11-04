<?php

namespace Tests\Feature;

use App\Models\Note;
use App\Models\Rating;
use App\Models\Subject;
use MongoDB\BSON\ObjectId;
use Tests\Support\InteractsWithNotes;
use Tests\TestCase;

class RatingTest extends TestCase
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

    public function test_a_user_can_create_change_and_remove_one_rating_per_note(): void
    {
        [$owner, $note] = $this->publishedNote();
        $first = $this->createNoteUser();
        $second = $this->createNoteUser();

        $this->actAsNoteUser($first)
            ->putJson('/api/notes/'.$note->id.'/rating', ['value' => 5])
            ->assertOk()
            ->assertJsonPath('data.my_rating', 5)
            ->assertJsonPath('data.rating_count', 1)
            ->assertJsonPath('data.rating_average', 5);

        $this->actAsNoteUser($second)
            ->putJson('/api/notes/'.$note->id.'/rating', ['value' => 4])
            ->assertOk()
            ->assertJsonPath('data.rating_count', 2)
            ->assertJsonPath('data.rating_average', 4.5);

        $this->actAsNoteUser($first)
            ->putJson('/api/notes/'.$note->id.'/rating', ['value' => 3])
            ->assertOk()
            ->assertJsonPath('data.my_rating', 3)
            ->assertJsonPath('data.rating_count', 2)
            ->assertJsonPath('data.rating_average', 3.5);

        $this->assertSame(2, Rating::where('note_id', new ObjectId((string) $note->id))->count());

        $stored = Note::whereKey($note->getKey())->first();

        $this->assertSame(2, $stored->rating_count);
        $this->assertSame(7, $stored->rating_sum);
        $this->assertSame(3.5, $stored->rating_average);

        $this->actAsNoteUser($first)
            ->getJson('/api/notes/'.$note->id)
            ->assertOk()
            ->assertJsonPath('data.my_rating', 3)
            ->assertJsonPath('data.rating_count', 2)
            ->assertJsonPath('data.rating_average', 3.5);

        $this->actAsNoteUser($second)
            ->getJson('/api/notes/'.$note->id)
            ->assertOk()
            ->assertJsonPath('data.my_rating', 4);

        $this->actAsNoteUser($first)
            ->getJson('/api/notes')
            ->assertOk()
            ->assertJsonMissingPath('data.0.my_rating');

        $this->actAsNoteUser($second)
            ->deleteJson('/api/notes/'.$note->id.'/rating')
            ->assertOk()
            ->assertJsonPath('data.my_rating', null)
            ->assertJsonPath('data.rating_count', 1)
            ->assertJsonPath('data.rating_average', 3);

        $this->assertSame(1, Rating::where('note_id', new ObjectId((string) $note->id))->count());

        $this->actAsNoteUser($second)
            ->getJson('/api/notes/'.$note->id)
            ->assertOk()
            ->assertJsonPath('data.my_rating', null);

        $this->assertStringNotContainsString('@example.com', $this->getJson('/api/notes/'.$note->id)->getContent());
        $this->assertNotSame((string) $owner->id, (string) $first->id);
    }

    public function test_repeated_rating_calls_do_not_create_duplicates_and_average_is_rounded(): void
    {
        [, $note] = $this->publishedNote();
        $first = $this->createNoteUser();
        $second = $this->createNoteUser();
        $third = $this->createNoteUser();

        foreach ([[$first, 4], [$second, 5], [$third, 5], [$first, 4]] as [$user, $value]) {
            $this->actAsNoteUser($user)
                ->putJson('/api/notes/'.$note->id.'/rating', ['value' => $value])
                ->assertOk();
        }

        $this->assertSame(3, Rating::where('note_id', new ObjectId((string) $note->id))->count());

        $stored = Note::whereKey($note->getKey())->first();

        $this->assertSame(3, $stored->rating_count);
        $this->assertSame(14, $stored->rating_sum);
        $this->assertSame(4.67, $stored->rating_average);
    }

    public function test_rating_validation_ownership_and_note_visibility_are_enforced(): void
    {
        [$owner, $note] = $this->publishedNote();
        $viewer = $this->createNoteUser();

        $this->actAsNoteUser($owner)
            ->putJson('/api/notes/'.$note->id.'/rating', ['value' => 5])
            ->assertForbidden();

        foreach ([0, 6, '4', 4.5, true] as $value) {
            $this->actAsNoteUser($viewer)
                ->putJson('/api/notes/'.$note->id.'/rating', ['value' => $value])
                ->assertStatus(422)
                ->assertJsonValidationErrors('value');
        }

        foreach (['hidden', 'removed', 'deleted'] as $status) {
            $hidden = $this->createNoteRecord($owner, $this->subjectFor($note), ['status' => $status]);

            $this->actAsNoteUser($viewer)
                ->putJson('/api/notes/'.$hidden->id.'/rating', ['value' => 5])
                ->assertNotFound();

            $this->actAsNoteUser($viewer)
                ->deleteJson('/api/notes/'.$hidden->id.'/rating')
                ->assertNotFound();
        }

        $this->assertSame(0, Rating::where('note_id', new ObjectId((string) $note->id))->count());
    }

    public function test_guests_suspended_users_and_missing_resources_are_rejected(): void
    {
        [, $note] = $this->publishedNote();
        $suspended = $this->createNoteUser('student', 'suspended');

        $this->putJson('/api/notes/'.$note->id.'/rating', ['value' => 5])->assertUnauthorized();
        $this->deleteJson('/api/notes/'.$note->id.'/rating')->assertUnauthorized();

        $this->actAsNoteUser($suspended)
            ->putJson('/api/notes/'.$note->id.'/rating', ['value' => 5])
            ->assertForbidden();

        $missing = str_repeat('a', 24);
        $viewer = $this->createNoteUser();

        $this->actAsNoteUser($viewer)
            ->putJson('/api/notes/'.$missing.'/rating', ['value' => 5])
            ->assertNotFound();

        $this->actAsNoteUser($viewer)
            ->putJson('/api/notes/not-an-object-id/rating', ['value' => 5])
            ->assertNotFound();

        $this->actAsNoteUser($viewer)
            ->deleteJson('/api/notes/'.$note->id.'/rating')
            ->assertNotFound();
    }

    private function publishedNote(): array
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $owner = $this->createNoteUser();
        $note = $this->createNoteRecord($owner, $subject, ['title' => 'NTEST Rating Note']);

        return [$owner, $note];
    }

    private function subjectFor(Note $note)
    {
        return Subject::whereKey($note->subject_id)->firstOrFail();
    }
}
