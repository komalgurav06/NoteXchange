<?php

namespace Tests\Feature;

use App\Models\Note;
use MongoDB\BSON\ObjectId;
use Tests\Support\InteractsWithNotes;
use Tests\TestCase;

class NoteListingTest extends TestCase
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

    public function test_list_shows_originals_with_copies_count_and_include_copies_lists_everything(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $owner = $this->createNoteUser();
        $other = $this->createNoteUser();
        $viewer = $this->createNoteUser();
        $bytes = self::pdfBytes('List shared');

        $original = $this->createNoteRecord($owner, $subject, [
            'title' => 'NTEST Listed Original',
            'bytes' => $bytes,
        ]);
        $firstCopy = $this->createNoteRecord($other, $subject, [
            'title' => 'NTEST Listed Copy One',
            'bytes' => $bytes,
            'duplicate_of_id' => new ObjectId((string) $original->id),
            'duplicate_status' => 'suspected',
            'created_at' => now()->subMinutes(10),
        ]);
        $secondCopy = $this->createNoteRecord($other, $subject, [
            'title' => 'NTEST Listed Copy Two',
            'bytes' => $bytes,
            'duplicate_of_id' => new ObjectId((string) $original->id),
            'duplicate_status' => 'suspected',
            'created_at' => now()->subMinutes(5),
        ]);

        $response = $this->actAsNoteUser($viewer)
            ->getJson('/api/notes')
            ->assertOk();

        $rows = collect($response->json('data'));
        $originalRow = $rows->firstWhere('id', (string) $original->id);

        $this->assertNotNull($originalRow);
        $this->assertSame(2, $originalRow['copies_count']);
        $this->assertNull($rows->firstWhere('id', (string) $firstCopy->id));
        $this->assertNull($rows->firstWhere('id', (string) $secondCopy->id));
        $this->assertSame(1, $response->json('meta.total'));
        $this->assertSame(20, $response->json('meta.per_page'));
        $this->assertNoForbiddenNoteFields($response->getContent());

        $withCopies = $this->actAsNoteUser($viewer)
            ->getJson('/api/notes?include_copies=1')
            ->assertOk();

        $ids = collect($withCopies->json('data'))->pluck('id')->all();

        $this->assertContains((string) $original->id, $ids);
        $this->assertContains((string) $firstCopy->id, $ids);
        $this->assertContains((string) $secondCopy->id, $ids);
        $this->assertSame(3, $withCopies->json('meta.total'));
        $this->assertNoForbiddenNoteFields($withCopies->getContent());
    }

    public function test_the_copies_endpoint_lists_published_copies_and_rejects_copies_or_missing_notes(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $owner = $this->createNoteUser();
        $other = $this->createNoteUser();
        $viewer = $this->createNoteUser();
        $bytes = self::pdfBytes('Copies endpoint');

        $original = $this->createNoteRecord($owner, $subject, [
            'title' => 'NTEST Copies Original',
            'bytes' => $bytes,
        ]);
        $copy = $this->createNoteRecord($other, $subject, [
            'title' => 'NTEST Copies Child',
            'bytes' => $bytes,
            'duplicate_of_id' => new ObjectId((string) $original->id),
            'duplicate_status' => 'suspected',
        ]);

        $response = $this->actAsNoteUser($viewer)
            ->getJson('/api/notes/'.$original->id.'/copies')
            ->assertOk()
            ->assertJsonPath('meta.total', 1);

        $this->assertSame((string) $copy->id, $response->json('data.0.id'));
        $this->assertSame((string) $original->id, $response->json('data.0.original.id'));
        $this->assertNoForbiddenNoteFields($response->getContent());

        $this->actAsNoteUser($viewer)
            ->getJson('/api/notes/'.$copy->id.'/copies')
            ->assertNotFound();

        $this->actAsNoteUser($viewer)
            ->getJson('/api/notes/'.str_repeat('a', 24).'/copies')
            ->assertNotFound();
    }

    public function test_filters_sorting_and_pagination_work(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $user = $this->createNoteUser();

        $oldest = $this->createNoteRecord($user, $subject, [
            'title' => 'NTEST Alpha Oldest',
            'material_type' => 'mid_sem',
            'tags' => ['alpha'],
            'download_count' => 5,
            'rating_average' => 2.0,
            'created_at' => now()->subDays(3),
        ]);
        $newest = $this->createNoteRecord($user, $subject, [
            'title' => 'NTEST Beta Newest',
            'material_type' => 'end_sem',
            'tags' => ['beta'],
            'download_count' => 10,
            'rating_average' => 4.5,
            'created_at' => now()->subDay(),
        ]);
        $middle = $this->createNoteRecord($user, $subject, [
            'title' => 'NTEST Alpha Middle',
            'material_type' => 'mid_sem',
            'tags' => ['alpha'],
            'download_count' => 1,
            'rating_average' => 5.0,
            'created_at' => now()->subDays(2),
        ]);

        $byType = $this->actAsNoteUser($user)
            ->getJson('/api/notes?material_type=mid_sem')
            ->assertOk();

        $this->assertEqualsCanonicalizing(
            [(string) $oldest->id, (string) $middle->id],
            collect($byType->json('data'))->pluck('id')->all(),
        );

        $byTag = $this->actAsNoteUser($user)
            ->getJson('/api/notes?tag=ALPHA')
            ->assertOk();

        $this->assertEqualsCanonicalizing(
            [(string) $oldest->id, (string) $middle->id],
            collect($byTag->json('data'))->pluck('id')->all(),
        );

        $bySubject = $this->actAsNoteUser($user)
            ->getJson('/api/notes?subject_id='.$subject->id)
            ->assertOk();

        $this->assertSame(3, $bySubject->json('meta.total'));

        $byDepartment = $this->actAsNoteUser($user)
            ->getJson('/api/notes?department_id='.$department->id.'&semester_id='.$semester->id)
            ->assertOk();

        $this->assertSame(3, $byDepartment->json('meta.total'));

        $newestFirst = collect($this->actAsNoteUser($user)->getJson('/api/notes?sort=newest')->json('data'))->pluck('id')->all();
        $this->assertSame([(string) $newest->id, (string) $middle->id, (string) $oldest->id], $newestFirst);

        $downloadsFirst = collect($this->actAsNoteUser($user)->getJson('/api/notes?sort=downloads')->json('data'))->pluck('id')->all();
        $this->assertSame([(string) $newest->id, (string) $oldest->id, (string) $middle->id], $downloadsFirst);

        $ratingsFirst = collect($this->actAsNoteUser($user)->getJson('/api/notes?sort=rating')->json('data'))->pluck('id')->all();
        $this->assertSame([(string) $middle->id, (string) $newest->id, (string) $oldest->id], $ratingsFirst);

        $this->actAsNoteUser($user)
            ->getJson('/api/notes?sort=unknown')
            ->assertStatus(422);

        $this->actAsNoteUser($user)
            ->getJson('/api/notes?department_id=not-an-object-id')
            ->assertStatus(422);

        for ($index = 0; $index < 19; $index++) {
            $this->createNoteRecord($user, $subject, [
                'title' => 'NTEST Page '.$index,
                'created_at' => now()->subMinutes($index + 1),
            ]);
        }

        $firstPage = $this->actAsNoteUser($user)->getJson('/api/notes')->assertOk();
        $secondPage = $this->actAsNoteUser($user)->getJson('/api/notes?page=2')->assertOk();

        $this->assertCount(20, $firstPage->json('data'));
        $this->assertSame(22, $firstPage->json('meta.total'));
        $this->assertCount(2, $secondPage->json('data'));
        $this->assertSame(2, $secondPage->json('meta.last_page'));
    }

    public function test_hidden_deleted_and_removed_notes_are_not_listed_and_hidden_visibility_is_enforced(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $owner = $this->createNoteUser();
        $other = $this->createNoteUser();
        $admin = $this->createNoteUser('super_admin');

        $published = $this->createNoteRecord($owner, $subject, ['title' => 'NTEST Published']);
        $hidden = $this->createNoteRecord($owner, $subject, ['title' => 'NTEST Hidden', 'status' => 'hidden']);
        $deleted = $this->createNoteRecord($owner, $subject, ['title' => 'NTEST Deleted', 'status' => 'deleted']);
        $removed = $this->createNoteRecord($owner, $subject, ['title' => 'NTEST Removed', 'status' => 'removed']);

        $list = $this->actAsNoteUser($other)->getJson('/api/notes')->assertOk();
        $ids = collect($list->json('data'))->pluck('id')->all();

        $this->assertSame([(string) $published->id], $ids);
        $this->assertNotContains((string) $hidden->id, $ids);
        $this->assertNotContains((string) $deleted->id, $ids);
        $this->assertNotContains((string) $removed->id, $ids);

        $this->actAsNoteUser($other)->getJson('/api/notes/'.$hidden->id)->assertNotFound();
        $this->actAsNoteUser($owner)->getJson('/api/notes/'.$hidden->id)->assertOk();
        $this->actAsNoteUser($admin)->getJson('/api/notes/'.$hidden->id)->assertOk();

        $this->actAsNoteUser($owner)->getJson('/api/notes/'.$deleted->id)->assertNotFound();
        $this->actAsNoteUser($admin)->getJson('/api/notes/'.$deleted->id)->assertNotFound();
        $this->actAsNoteUser($owner)->getJson('/api/notes/'.$removed->id)->assertNotFound();
    }

    public function test_operator_injection_and_array_parameters_are_rejected(): void
    {
        $user = $this->createNoteUser();

        $this->actAsNoteUser($user)
            ->getJson('/api/notes?status[$ne]=x')
            ->assertStatus(422);

        $this->actAsNoteUser($user)
            ->getJson('/api/notes?department_id[]='.str_repeat('a', 24))
            ->assertStatus(422);

        $this->actAsNoteUser($user)
            ->getJson('/api/notes?material_type[$ne]=x')
            ->assertStatus(422);
    }

    public function test_a_search_term_with_regex_characters_is_escaped(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $user = $this->createNoteUser();

        $special = $this->createNoteRecord($user, $subject, [
            'title' => 'NTEST C++ (Notes) [2025]',
        ]);
        $plain = $this->createNoteRecord($user, $subject, [
            'title' => 'NTEST Plain Title',
        ]);

        $response = $this->actAsNoteUser($user)
            ->getJson('/api/notes?'.http_build_query(['q' => 'C++ (Notes) [2025]']))
            ->assertOk();

        $this->assertSame([(string) $special->id], collect($response->json('data'))->pluck('id')->all());

        $literal = $this->actAsNoteUser($user)
            ->getJson('/api/notes?'.http_build_query(['q' => '.*']))
            ->assertOk();

        $this->assertSame([], $literal->json('data'));

        $this->assertNotContains((string) $plain->id, collect($response->json('data'))->pluck('id')->all());
    }
}
