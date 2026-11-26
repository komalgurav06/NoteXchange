<?php

namespace Tests\Feature;

use App\Models\Notification;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use MongoDB\BSON\ObjectId;
use Tests\Support\InteractsWithNotes;
use Tests\TestCase;

class NotificationTest extends TestCase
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

    public function test_list_returns_only_my_notifications_newest_first_and_paginates_twenty_per_page(): void
    {
        $me = $this->createNoteUser();
        $other = $this->createNoteUser();

        $mine = [];

        for ($index = 0; $index < 22; $index++) {
            $mine[] = $this->createNotification($me, [
                'title' => 'Mine '.$index,
                'created_at' => now()->subMinutes($index),
            ]);
        }

        $theirs = [];

        for ($index = 0; $index < 3; $index++) {
            $theirs[] = $this->createNotification($other, [
                'title' => 'Theirs '.$index,
                'created_at' => now()->subMinutes($index),
            ]);
        }

        $mineIds = array_map(fn (Notification $notification): string => (string) $notification->id, $mine);
        $theirsIds = array_map(fn (Notification $notification): string => (string) $notification->id, $theirs);

        $firstPage = $this->actAsNoteUser($me)
            ->getJson('/api/notifications')
            ->assertOk();

        $secondPage = $this->actAsNoteUser($me)
            ->getJson('/api/notifications?page=2')
            ->assertOk();

        $this->assertCount(20, $firstPage->json('data'));
        $this->assertSame(array_slice($mineIds, 0, 20), collect($firstPage->json('data'))->pluck('id')->all());
        $this->assertCount(2, $secondPage->json('data'));
        $this->assertSame(array_slice($mineIds, 20), collect($secondPage->json('data'))->pluck('id')->all());
        $this->assertSame(22, $firstPage->json('meta.total'));
        $this->assertSame(20, $firstPage->json('meta.per_page'));
        $this->assertSame(2, $firstPage->json('meta.last_page'));

        foreach (array_merge($firstPage->json('data'), $secondPage->json('data')) as $row) {
            $this->assertNotContains($row['id'], $theirsIds);
        }

        $otherList = $this->actAsNoteUser($other)
            ->getJson('/api/notifications')
            ->assertOk();

        $this->assertSame($theirsIds, collect($otherList->json('data'))->pluck('id')->all());
    }

    public function test_unread_filter_accepts_only_plain_zero_or_one(): void
    {
        $user = $this->createNoteUser();
        $unread = $this->createNotification($user, ['title' => 'Unread']);
        $read = $this->createNotification($user, ['title' => 'Read', 'read_at' => now()->subMinute()]);

        $filtered = $this->actAsNoteUser($user)
            ->getJson('/api/notifications?unread=1')
            ->assertOk();

        $readFiltered = $this->actAsNoteUser($user)
            ->getJson('/api/notifications?unread=0')
            ->assertOk();

        $this->assertSame([(string) $unread->id], collect($filtered->json('data'))->pluck('id')->all());
        $this->assertSame([(string) $read->id], collect($readFiltered->json('data'))->pluck('id')->all());
        $this->assertSame(1, $filtered->json('meta.total'));
    }

    public function test_operator_injection_and_array_parameters_are_rejected(): void
    {
        $user = $this->createNoteUser();

        foreach ([
            'unread=2',
            'unread=true',
            'unread[$ne]=1',
            'unread[]=1',
            'page[]=1',
            'unread.0=1',
            'unknown=1',
        ] as $query) {
            $this->actAsNoteUser($user)
                ->getJson('/api/notifications?'.$query)
                ->assertStatus(422);
        }
    }

    public function test_query_count_stays_constant_as_notifications_grow(): void
    {
        $user = $this->createNoteUser();

        for ($index = 0; $index < 5; $index++) {
            $this->createNotification($user, [
                'title' => 'Small '.$index,
                'created_at' => now()->subMinutes($index),
            ]);
        }

        $smallCount = $this->queryCountFor(function () use ($user): void {
            $this->actAsNoteUser($user)
                ->getJson('/api/notifications')
                ->assertOk();
        });

        for ($index = 5; $index < 55; $index++) {
            $this->createNotification($user, [
                'title' => 'Large '.$index,
                'created_at' => now()->subMinutes($index),
            ]);
        }

        $largeCount = $this->queryCountFor(function () use ($user): void {
            $this->actAsNoteUser($user)
                ->getJson('/api/notifications')
                ->assertOk();
        });

        $this->assertGreaterThan(0, $smallCount);
        $this->assertSame($smallCount, $largeCount);
    }

    public function test_unread_count_is_correct_and_drops_after_reading_one_and_read_all(): void
    {
        $me = $this->createNoteUser();
        $other = $this->createNoteUser();

        $first = $this->createNotification($me, ['title' => 'First unread']);
        $this->createNotification($me, ['title' => 'Second unread']);
        $this->createNotification($me, ['title' => 'Third unread']);
        $this->createNotification($me, ['title' => 'Already read', 'read_at' => now()->subMinute()]);
        $this->createNotification($other, ['title' => 'Other unread one']);
        $this->createNotification($other, ['title' => 'Other unread two']);

        $this->actAsNoteUser($me)
            ->getJson('/api/notifications/unread-count')
            ->assertOk()
            ->assertJsonPath('unread_count', 3);

        $this->actAsNoteUser($me)
            ->postJson('/api/notifications/'.$first->id.'/read')
            ->assertOk();

        $this->actAsNoteUser($me)
            ->getJson('/api/notifications/unread-count')
            ->assertOk()
            ->assertJsonPath('unread_count', 2);

        $this->actAsNoteUser($me)
            ->postJson('/api/notifications/read-all')
            ->assertOk()
            ->assertJsonPath('updated', 2);

        $this->actAsNoteUser($me)
            ->getJson('/api/notifications/unread-count')
            ->assertOk()
            ->assertJsonPath('unread_count', 0);

        $this->actAsNoteUser($other)
            ->getJson('/api/notifications/unread-count')
            ->assertOk()
            ->assertJsonPath('unread_count', 2);
    }

    public function test_read_marks_only_mine_is_idempotent_and_hides_other_or_missing_notifications(): void
    {
        $me = $this->createNoteUser();
        $other = $this->createNoteUser();

        $mine = $this->createNotification($me, ['title' => 'Mine']);
        $theirs = $this->createNotification($other, ['title' => 'Theirs']);

        $firstResponse = $this->actAsNoteUser($me)
            ->postJson('/api/notifications/'.$mine->id.'/read')
            ->assertOk();

        $firstReadAt = $firstResponse->json('data.read_at');
        $this->assertNotNull($firstReadAt);
        $this->assertTrue($firstResponse->json('data.read'));

        $secondResponse = $this->actAsNoteUser($me)
            ->postJson('/api/notifications/'.$mine->id.'/read')
            ->assertOk();

        $this->assertSame($firstReadAt, $secondResponse->json('data.read_at'));
        $this->assertSame($firstReadAt, Notification::find($mine->id)->read_at?->toISOString());
        $this->assertNull(Notification::find($theirs->id)->read_at);

        $this->actAsNoteUser($me)
            ->postJson('/api/notifications/'.$theirs->id.'/read')
            ->assertNotFound();

        $this->actAsNoteUser($me)
            ->postJson('/api/notifications/'.(string) new ObjectId.'/read')
            ->assertNotFound();

        $this->actAsNoteUser($me)
            ->postJson('/api/notifications/not-an-object-id/read')
            ->assertNotFound();
    }

    public function test_read_all_updates_only_my_notifications_and_returns_the_right_count(): void
    {
        $me = $this->createNoteUser();
        $other = $this->createNoteUser();

        $first = $this->createNotification($me, ['title' => 'Mine one']);
        $second = $this->createNotification($me, ['title' => 'Mine two']);
        $third = $this->createNotification($me, ['title' => 'Mine three']);
        $alreadyRead = $this->createNotification($me, [
            'title' => 'Mine read',
            'read_at' => now()->subDay(),
        ]);
        $alreadyReadAt = $alreadyRead->read_at?->toISOString();
        $otherUnread = $this->createNotification($other, ['title' => 'Other unread']);

        $this->actAsNoteUser($me)
            ->postJson('/api/notifications/read-all')
            ->assertOk()
            ->assertJsonPath('updated', 3);

        foreach ([$first, $second, $third] as $notification) {
            $this->assertNotNull(Notification::find($notification->id)->read_at);
        }

        $this->assertSame($alreadyReadAt, Notification::find($alreadyRead->id)->read_at?->toISOString());
        $this->assertNull(Notification::find($otherUnread->id)->read_at);

        $this->actAsNoteUser($me)
            ->postJson('/api/notifications/read-all')
            ->assertOk()
            ->assertJsonPath('updated', 0);
    }

    public function test_response_exposes_only_safe_fields_and_returns_text_unchanged(): void
    {
        $user = $this->createNoteUser();
        $noteId = (string) new ObjectId;
        $subjectId = (string) new ObjectId;
        $title = '<script>alert(1)</script>';
        $body = '<b>plain</b> & text';

        $this->createNotification($user, [
            'type' => 'comment_reply',
            'title' => $title,
            'body' => $body,
            'dedupe_key' => 'internal:key',
            'data' => [
                'note_id' => $noteId,
                'comment_id' => 123,
                'request_id' => 'not-an-id',
                'subject_id' => $subjectId,
                'status' => 'approved',
                'email' => 'secret@example.com',
                'file_path' => 'notes/private.pdf',
                'password_hash' => 'hash-value',
                'nested' => ['unexpected' => true],
            ],
        ]);

        $response = $this->actAsNoteUser($user)
            ->getJson('/api/notifications')
            ->assertOk();

        $row = $response->json('data.0');

        $this->assertSame([
            'id',
            'type',
            'title',
            'body',
            'data',
            'read',
            'read_at',
            'created_at',
        ], array_keys($row));
        $this->assertSame($title, $row['title']);
        $this->assertSame($body, $row['body']);
        $this->assertSame(['note_id', 'subject_id', 'status'], array_keys($row['data']));
        $this->assertSame($noteId, $row['data']['note_id']);
        $this->assertSame($subjectId, $row['data']['subject_id']);
        $this->assertSame('approved', $row['data']['status']);
        $this->assertFalse($row['read']);

        $content = $response->getContent();

        foreach ([
            'user_id',
            'dedupe_key',
            'comment_id',
            'request_id',
            'email',
            'file_path',
            'password_hash',
            'nested',
            'secret@example.com',
            'notes/private.pdf',
        ] as $forbidden) {
            $this->assertStringNotContainsString($forbidden, $content);
        }
    }

    public function test_guests_are_unauthenticated_and_non_approved_users_are_forbidden(): void
    {
        $this->getJson('/api/notifications')->assertUnauthorized();
        $this->getJson('/api/notifications/unread-count')->assertUnauthorized();

        foreach (['pending', 'rejected', 'suspended'] as $status) {
            $user = $this->createNoteUser('student', $status);

            $this->actAsNoteUser($user)
                ->getJson('/api/notifications')
                ->assertForbidden();

            $this->actAsNoteUser($user)
                ->getJson('/api/notifications/unread-count')
                ->assertForbidden();
        }
    }

    private function createNotification(User $user, array $overrides = []): Notification
    {
        $notification = new Notification;
        $notification->fill([
            'type' => 'comment_reply',
            'title' => 'Test notification',
            'body' => 'Test body',
            'data' => [],
        ]);
        $notification->forceFill(array_merge([
            'user_id' => new ObjectId((string) $user->id),
            'read_at' => null,
            'created_at' => now(),
            'updated_at' => now(),
        ], $overrides));
        $notification->save();

        return $notification;
    }

    private function queryCountFor(callable $callback): int
    {
        $connection = DB::connection('mongodb');
        $connection->flushQueryLog();
        $connection->enableQueryLog();

        try {
            $callback();

            return count($connection->getQueryLog());
        } finally {
            $connection->disableQueryLog();
            $connection->flushQueryLog();
        }
    }
}
