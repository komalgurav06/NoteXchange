<?php

namespace Tests\Feature;

use App\Models\Note;
use App\Models\PointsHistory;
use App\Models\Rating;
use App\Models\Subject;
use App\Models\User;
use App\Services\PointsService;
use Carbon\Carbon;
use Mockery;
use MongoDB\BSON\ObjectId;
use RuntimeException;
use Tests\Support\InteractsWithPoints;
use Tests\TestCase;

class PointsRulesTest extends TestCase
{
    use InteractsWithPoints;

    protected function setUp(): void
    {
        parent::setUp();
        $this->setUpPointsEnvironment();
    }

    protected function tearDown(): void
    {
        $this->tearDownPointsEnvironment();
        parent::tearDown();
    }

    public function test_original_uploads_award_ten_points_and_copies_award_nothing(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $owner = $this->createNoteUser('student', 'approved', $department, $semester);
        $copier = $this->createNoteUser('student', 'approved', $department, $semester);
        $bytes = self::pdfBytes('Points Upload');

        $this->actAsNoteUser($owner)
            ->post('/api/notes', $this->notePayload($subject, $bytes), ['Accept' => 'application/json'])
            ->assertCreated();

        $this->assertSame(10, $this->pointsOf($owner));
        $this->assertSame(10, $this->historySumFor($owner));
        $this->assertSame(1, PointsHistory::where('idempotency_key', 'note:'.(string) Note::first()->id.':upload')->count());

        $this->actAsNoteUser($copier)
            ->post('/api/notes', $this->notePayload($subject, $bytes), ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJsonPath('data.is_copy', true);

        $this->assertSame(0, $this->pointsOf($copier));
        $this->assertSame(0, $this->historySumFor($copier));
        $this->assertSame(10, $this->pointsOf($owner));

        $this->actAsNoteUser($owner)
            ->post('/api/notes', $this->notePayload($subject, $bytes), ['Accept' => 'application/json'])
            ->assertStatus(409);

        $this->assertSame(10, $this->pointsOf($owner));
    }

    public function test_rating_values_map_to_uploader_points_and_raters_earn_nothing(): void
    {
        [, $note] = $this->noteWithOwner();
        $uploader = User::whereKey($note->uploader_id)->firstOrFail();
        $values = [5 => 2, 4 => 2, 3 => 1, 2 => 0, 1 => 0];

        foreach ($values as $value => $expected) {
            $rater = $this->createNoteUser();
            $before = $this->pointsOf($uploader);

            $this->actAsNoteUser($rater)
                ->putJson('/api/notes/'.$note->id.'/rating', ['value' => $value])
                ->assertOk();

            $this->assertSame($before + $expected, $this->pointsOf($uploader));
            $this->assertSame(0, $this->pointsOf($rater));
        }

        $this->assertSame(5, $this->pointsOf($uploader));
        $this->assertSame($this->historySumFor($uploader), $this->pointsOf($uploader));
    }

    public function test_rating_points_are_capped_at_forty_per_note_and_adjust_on_change_and_delete(): void
    {
        [, $note] = $this->noteWithOwner();
        $uploader = User::whereKey($note->uploader_id)->firstOrFail();
        $raters = [];

        for ($i = 0; $i < 21; $i++) {
            $raters[] = $this->createNoteUser();
        }

        foreach ($raters as $rater) {
            $this->actAsNoteUser($rater)
                ->putJson('/api/notes/'.$note->id.'/rating', ['value' => 5])
                ->assertOk();
        }

        $this->assertSame(40, $this->pointsOf($uploader));
        $this->assertSame(20, PointsHistory::where('note_id', new ObjectId((string) $note->id))->where('reason', 'rating')->count());

        $this->actAsNoteUser($raters[0])
            ->putJson('/api/notes/'.$note->id.'/rating', ['value' => 3])
            ->assertOk();

        $this->assertSame(39, $this->pointsOf($uploader));

        $this->actAsNoteUser($raters[0])
            ->putJson('/api/notes/'.$note->id.'/rating', ['value' => 1])
            ->assertOk();

        $this->assertSame(38, $this->pointsOf($uploader));

        $this->actAsNoteUser($raters[1])
            ->deleteJson('/api/notes/'.$note->id.'/rating')
            ->assertOk();

        $this->assertSame(36, $this->pointsOf($uploader));
        $this->assertSame($this->historySumFor($uploader), $this->pointsOf($uploader));
    }

    public function test_repeated_and_duplicate_point_events_never_double_count(): void
    {
        [$owner, $note] = $this->noteWithOwner();
        $service = app(PointsService::class);
        $service->awardNoteUpload($note);
        $service->awardNoteUpload($note);
        $this->assertSame(10, $this->pointsOf($owner));

        $rating = new Rating;
        $rating->forceFill([
            'note_id' => new ObjectId((string) $note->id),
            'user_id' => new ObjectId((string) $this->createNoteUser()->getKey()),
            'value' => 5,
            'status' => 'active',
        ]);
        $rating->save();
        $service->syncRating($rating, $note, 5);
        $service->syncRating($rating, $note, 5);
        $this->assertSame(12, $this->pointsOf($owner));

        $requester = $this->createNoteUser();
        $request = $this->createPointRequest($requester, $this->subjectFor($note), ['created_at' => Carbon::now()->subMinute()]);
        $request->forceFill([
            'status' => 'fulfilled',
            'fulfilled_note_id' => new ObjectId((string) $note->id),
            'fulfilled_by' => new ObjectId((string) $owner->getKey()),
            'fulfilled_at' => Carbon::now(),
        ])->save();
        $service->awardRequestFulfilled($request, $note, $owner);
        $service->awardRequestFulfilled($request, $note, $owner);
        $this->assertSame(27, $this->pointsOf($owner));
        $this->assertSame($this->historySumFor($owner), $this->pointsOf($owner));
    }

    public function test_owner_deletion_reverses_upload_rating_and_fulfillment_points(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $owner = $this->createNoteUser('student', 'approved', $department, $semester);
        $rater = $this->createNoteUser();
        $requester = $this->createNoteUser();
        $request = $this->createPointRequest($requester, $subject, ['created_at' => Carbon::now()->subMinute()]);
        $bytes = self::pdfBytes('Owner Reverse');

        $upload = $this->actAsNoteUser($owner)
            ->post('/api/notes', $this->notePayload($subject, $bytes, ['title' => 'NTEST Owner Reverse']), ['Accept' => 'application/json'])
            ->assertCreated();
        $noteId = $upload->json('data.id');
        $note = Note::whereKey(new ObjectId($noteId))->firstOrFail();

        $this->actAsNoteUser($rater)
            ->putJson('/api/notes/'.$noteId.'/rating', ['value' => 5])
            ->assertOk();

        $this->actAsNoteUser($owner)
            ->postJson('/api/requests/'.$request->id.'/fulfill', ['note_id' => $noteId])
            ->assertOk();

        $this->assertSame(27, $this->pointsOf($owner));

        $this->actAsNoteUser($owner)
            ->deleteJson('/api/notes/'.$noteId)
            ->assertNoContent();

        $this->assertSame(0, $this->pointsOf($owner));
        $this->assertSame(0, $this->pointsOf($rater));
        $this->assertSame(0, $this->historySumFor($owner));
        $this->assertSame(1, PointsHistory::where('reason', 'reversal')->where('note_id', new ObjectId($noteId))->count());
        $this->assertSame($note->subject_id !== null, true);
    }

    public function test_super_admin_deletion_reverses_original_and_copies(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $owner = $this->createNoteUser('student', 'approved', $department, $semester);
        $copier = $this->createNoteUser('student', 'approved', $department, $semester);
        $rater = $this->createNoteUser();
        $admin = $this->createNoteUser('super_admin');
        $bytes = self::pdfBytes('Admin Reverse');

        $upload = $this->actAsNoteUser($owner)
            ->post('/api/notes', $this->notePayload($subject, $bytes, ['title' => 'NTEST Admin Reverse']), ['Accept' => 'application/json'])
            ->assertCreated();
        $noteId = $upload->json('data.id');

        $this->actAsNoteUser($copier)
            ->post('/api/notes', $this->notePayload($subject, $bytes, ['title' => 'NTEST Admin Reverse Copy']), ['Accept' => 'application/json'])
            ->assertCreated();

        $this->actAsNoteUser($rater)
            ->putJson('/api/notes/'.$noteId.'/rating', ['value' => 5])
            ->assertOk();

        $this->assertSame(12, $this->pointsOf($owner));
        $this->assertSame(0, $this->pointsOf($copier));

        $this->actAsNoteUser($admin)
            ->deleteJson('/api/notes/'.$noteId)
            ->assertNoContent();

        $this->assertSame(0, $this->pointsOf($owner));
        $this->assertSame(0, $this->pointsOf($copier));
        $this->assertSame(0, $this->pointsOf($rater));
        $this->assertSame(0, $this->historySumFor($owner));
    }

    public function test_removing_a_fulfilled_request_reverses_fulfillment_points_once(): void
    {
        [$fulfiller, $note] = $this->noteWithOwner();
        $requester = $this->createNoteUser();
        $admin = $this->createNoteUser('super_admin');
        $request = $this->createPointRequest($requester, $this->subjectFor($note), ['created_at' => Carbon::now()->subMinute()]);

        $this->actAsNoteUser($fulfiller)
            ->postJson('/api/requests/'.$request->id.'/fulfill', ['note_id' => (string) $note->id])
            ->assertOk();

        $this->assertSame(15, $this->pointsOf($fulfiller));

        $this->actAsNoteUser($admin)
            ->deleteJson('/api/admin/requests/'.$request->id, ['reason' => 'Removed by admin after review.'])
            ->assertOk();

        $this->assertSame(0, $this->pointsOf($fulfiller));
        $this->assertSame(0, $this->historySumFor($fulfiller));
        $this->assertSame(1, PointsHistory::where('reason', 'reversal')->where('request_id', new ObjectId((string) $request->id))->count());

        $this->actAsNoteUser($admin)
            ->deleteJson('/api/admin/requests/'.$request->id, ['reason' => 'Removed again after review.'])
            ->assertStatus(409);

        $this->assertSame(0, $this->pointsOf($fulfiller));
    }

    public function test_points_history_rows_cannot_be_updated_or_deleted_through_the_model(): void
    {
        $user = $this->createNoteUser();
        $entry = new PointsHistory;
        $entry->forceFill([
            'user_id' => new ObjectId((string) $user->id),
            'points' => 10,
            'reason' => 'note_upload',
            'source_type' => 'note',
            'source_id' => new ObjectId,
            'idempotency_key' => 'immutable:test',
        ]);
        $entry->save();

        try {
            $entry->points = 99;
            $entry->save();
            $this->fail('Updating points history through the model should throw.');
        } catch (RuntimeException $exception) {
            $this->assertSame('Points history is append-only.', $exception->getMessage());
        }

        try {
            $entry->delete();
            $this->fail('Deleting points history through the model should throw.');
        } catch (RuntimeException $exception) {
            $this->assertSame('Points history is append-only.', $exception->getMessage());
        }

        try {
            $entry->update(['points' => 5]);
            $this->fail('Mass updating points history through the model should throw.');
        } catch (RuntimeException $exception) {
            $this->assertSame('Points history is append-only.', $exception->getMessage());
        }

        $this->assertSame(1, PointsHistory::where('idempotency_key', 'immutable:test')->count());
        $this->assertSame(10, (int) PointsHistory::where('idempotency_key', 'immutable:test')->first()->points);
    }

    public function test_hook_failures_do_not_break_the_main_actions(): void
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $owner = $this->createNoteUser('student', 'approved', $department, $semester);
        $rater = $this->createNoteUser();
        $points = Mockery::mock(PointsService::class);
        $points->shouldReceive('awardNoteUpload')->once()->andThrow(new RuntimeException('boom'));
        $points->shouldReceive('syncRating')->once()->andThrow(new RuntimeException('boom'));
        $this->app->instance(PointsService::class, $points);

        $upload = $this->actAsNoteUser($owner)
            ->post('/api/notes', $this->notePayload($subject, self::pdfBytes('Hook Failure')), ['Accept' => 'application/json'])
            ->assertCreated();

        $this->actAsNoteUser($rater)
            ->putJson('/api/notes/'.$upload->json('data.id').'/rating', ['value' => 5])
            ->assertOk();

        $this->assertSame(0, $this->pointsOf($owner));
        $this->assertSame(0, PointsHistory::count());
        $this->assertSame(1, Note::whereKey(new ObjectId($upload->json('data.id')))->count());
    }

    private function noteWithOwner(): array
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $owner = $this->createNoteUser('student', 'approved', $department, $semester);
        $note = $this->createNoteRecord($owner, $subject, ['title' => 'NTEST Points Note']);

        return [$owner, $note];
    }

    private function subjectFor(Note $note)
    {
        return Subject::whereKey($note->subject_id)->firstOrFail();
    }
}
