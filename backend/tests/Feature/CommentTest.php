<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Comment;
use App\Models\Note;
use App\Models\Notification;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use MongoDB\BSON\ObjectId;
use Tests\Support\InteractsWithNotes;
use Tests\TestCase;

class CommentTest extends TestCase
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

    public function test_comments_can_be_created_and_listed_with_replies_and_safe_fields(): void
    {
        [$owner, $note] = $this->publishedNote();
        $author = $this->createNoteUser();
        $replier = $this->createNoteUser();
        $viewer = $this->createNoteUser();

        $parentResponse = $this->actAsNoteUser($author)
            ->postJson('/api/notes/'.$note->id.'/comments', ['body' => '  Parent body  '])
            ->assertCreated()
            ->assertJsonPath('data.body', 'Parent body')
            ->assertJsonPath('data.parent_id', null)
            ->assertJsonPath('data.deleted', false)
            ->assertJsonPath('data.is_mine', true)
            ->assertJsonPath('data.replies_count', 0)
            ->assertJsonPath('data.replies', [])
            ->assertJsonPath('data.user.id', (string) $author->id);

        $parentId = $parentResponse->json('data.id');
        $this->assertSame(['id', 'name'], array_keys($parentResponse->json('data.user')));

        $this->actAsNoteUser($replier)
            ->postJson('/api/notes/'.$note->id.'/comments', [
                'body' => 'Reply body',
                'parent_id' => $parentId,
            ])
            ->assertCreated()
            ->assertJsonPath('data.body', 'Reply body')
            ->assertJsonPath('data.parent_id', $parentId)
            ->assertJsonPath('data.is_mine', true)
            ->assertJsonMissingPath('data.replies_count');

        $response = $this->actAsNoteUser($viewer)
            ->getJson('/api/notes/'.$note->id.'/comments')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $parentId)
            ->assertJsonPath('data.0.body', 'Parent body')
            ->assertJsonPath('data.0.replies_count', 1)
            ->assertJsonPath('data.0.replies.0.body', 'Reply body')
            ->assertJsonPath('data.0.replies.0.parent_id', $parentId)
            ->assertJsonPath('data.0.replies.0.user.id', (string) $replier->id)
            ->assertJsonPath('data.0.replies.0.is_mine', false)
            ->assertJsonPath('data.0.is_mine', false);

        $this->assertStringNotContainsString('@example.com', $response->getContent());
        $this->assertStringNotContainsString('report_count', $response->getContent());
        $this->assertSame(2, Note::whereKey($note->getKey())->first()->comment_count);
        $this->assertNotSame((string) $owner->id, (string) $author->id);
    }

    public function test_top_level_comments_are_paginated_and_replies_are_capped_at_twenty(): void
    {
        [, $note] = $this->publishedNote();
        $author = $this->createNoteUser();
        $viewer = $this->createNoteUser();
        $topLevel = [];

        for ($index = 0; $index < 22; $index++) {
            $topLevel[] = $this->createCommentRecord($note, $author, [
                'body' => 'Top level '.$index,
                'created_at' => now()->subMinutes($index),
            ]);
        }

        for ($index = 0; $index < 21; $index++) {
            $this->createCommentRecord($note, $author, [
                'body' => 'Reply '.$index,
                'parent_id' => new ObjectId((string) $topLevel[0]->id),
                'created_at' => now()->addSeconds($index),
            ]);
        }

        $firstPage = $this->actAsNoteUser($viewer)
            ->getJson('/api/notes/'.$note->id.'/comments')
            ->assertOk()
            ->assertJsonPath('meta.current_page', 1)
            ->assertJsonPath('meta.per_page', 20)
            ->assertJsonPath('meta.total', 22)
            ->assertJsonPath('meta.last_page', 2)
            ->assertJsonPath('data.0.id', (string) $topLevel[0]->id)
            ->assertJsonPath('data.0.replies_count', 21);

        $this->assertCount(20, $firstPage->json('data'));
        $this->assertCount(20, $firstPage->json('data.0.replies'));
        $this->assertSame('Reply 0', $firstPage->json('data.0.replies.0.body'));
        $this->assertSame('Reply 19', $firstPage->json('data.0.replies.19.body'));

        $secondPage = $this->actAsNoteUser($viewer)
            ->getJson('/api/notes/'.$note->id.'/comments?page=2')
            ->assertOk()
            ->assertJsonPath('meta.current_page', 2);

        $this->assertCount(2, $secondPage->json('data'));
        $this->assertEqualsCanonicalizing(
            [(string) $topLevel[20]->id, (string) $topLevel[21]->id],
            collect($secondPage->json('data'))->pluck('id')->all(),
        );
    }

    public function test_deleted_parents_are_hidden_unless_they_still_have_visible_replies(): void
    {
        [, $note] = $this->publishedNote();
        $author = $this->createNoteUser();
        $viewer = $this->createNoteUser();

        $deletedWithoutReplies = $this->createCommentRecord($note, $author, ['body' => 'Delete me']);
        $deletedWithReply = $this->createCommentRecord($note, $author, ['body' => 'Keep me visible']);
        $this->createCommentRecord($note, $author, [
            'body' => 'Visible reply',
            'parent_id' => new ObjectId((string) $deletedWithReply->id),
        ]);

        $this->actAsNoteUser($author)
            ->deleteJson('/api/comments/'.$deletedWithoutReplies->id)
            ->assertNoContent();

        $this->actAsNoteUser($author)
            ->deleteJson('/api/comments/'.$deletedWithReply->id)
            ->assertNoContent();

        $rows = $this->actAsNoteUser($viewer)
            ->getJson('/api/notes/'.$note->id.'/comments')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->json('data');

        $this->assertSame((string) $deletedWithReply->id, $rows[0]['id']);
        $this->assertNull($rows[0]['body']);
        $this->assertTrue($rows[0]['deleted']);
        $this->assertSame(1, $rows[0]['replies_count']);
        $this->assertSame('Visible reply', $rows[0]['replies'][0]['body']);
        $this->assertSame(0, Note::whereKey($note->getKey())->first()->comment_count);
    }

    public function test_authors_can_edit_and_delete_and_admin_deletion_is_audited(): void
    {
        [, $note] = $this->publishedNote();
        $author = $this->createNoteUser();
        $other = $this->createNoteUser();
        $admin = $this->createNoteUser('super_admin');

        $commentId = $this->actAsNoteUser($author)
            ->postJson('/api/notes/'.$note->id.'/comments', ['body' => 'Original body'])
            ->assertCreated()
            ->json('data.id');

        $this->actAsNoteUser($other)
            ->patchJson('/api/comments/'.$commentId, ['body' => 'Hacked body'])
            ->assertForbidden();

        $edited = $this->actAsNoteUser($author)
            ->patchJson('/api/comments/'.$commentId, ['body' => '  Edited body  '])
            ->assertOk()
            ->assertJsonPath('data.body', 'Edited body')
            ->assertJsonPath('data.is_mine', true);

        $this->assertNotNull($edited->json('data.edited_at'));
        $this->assertSame('Edited body', Comment::whereKey(new ObjectId($commentId))->first()->body);

        $this->actAsNoteUser($other)
            ->deleteJson('/api/comments/'.$commentId)
            ->assertForbidden();

        $this->actAsNoteUser($admin)
            ->deleteJson('/api/comments/'.$commentId)
            ->assertNoContent();

        $this->assertSame('deleted', Comment::whereKey(new ObjectId($commentId))->first()->status);
        $this->assertSame(0, Note::whereKey($note->getKey())->first()->comment_count);

        $audit = AuditLog::where('action', 'comment_deleted')
            ->where('target_type', 'comment')
            ->where('target_id', new ObjectId($commentId))
            ->first();

        $this->assertNotNull($audit);
        $this->assertSame((string) $admin->id, (string) $audit->actor_id);

        $secondId = $this->actAsNoteUser($author)
            ->postJson('/api/notes/'.$note->id.'/comments', ['body' => 'Second body'])
            ->assertCreated()
            ->json('data.id');

        $this->actAsNoteUser($author)
            ->deleteJson('/api/comments/'.$secondId)
            ->assertNoContent();

        $this->assertSame('deleted', Comment::whereKey(new ObjectId($secondId))->first()->status);
        $this->assertSame(0, Note::whereKey($note->getKey())->first()->comment_count);
    }

    public function test_comment_bodies_and_parent_relationships_are_validated(): void
    {
        [$owner, $note, $subject] = $this->publishedNote();
        $otherNote = $this->createNoteRecord($owner, $subject, ['title' => 'NTEST Other Comment Note']);
        $author = $this->createNoteUser();
        $viewer = $this->createNoteUser();

        $parent = $this->createCommentRecord($note, $author, ['body' => 'Parent comment']);
        $reply = $this->createCommentRecord($note, $author, [
            'body' => 'Reply comment',
            'parent_id' => new ObjectId((string) $parent->id),
        ]);
        $otherParent = $this->createCommentRecord($otherNote, $author, ['body' => 'Other parent']);
        $hiddenParent = $this->createCommentRecord($note, $author, [
            'body' => 'Hidden parent',
            'status' => 'hidden',
        ]);

        $this->actAsNoteUser($viewer)
            ->postJson('/api/notes/'.$note->id.'/comments', [
                'body' => 'Nested reply',
                'parent_id' => (string) $reply->id,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('parent_id');

        $this->actAsNoteUser($viewer)
            ->postJson('/api/notes/'.$note->id.'/comments', [
                'body' => 'Cross note reply',
                'parent_id' => (string) $otherParent->id,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('parent_id');

        $this->actAsNoteUser($viewer)
            ->postJson('/api/notes/'.$note->id.'/comments', [
                'body' => 'Hidden parent reply',
                'parent_id' => (string) $hiddenParent->id,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('parent_id');

        foreach (['   ', str_repeat('a', 1001), "Bad \x00 body"] as $body) {
            $this->actAsNoteUser($viewer)
                ->postJson('/api/notes/'.$note->id.'/comments', ['body' => $body])
                ->assertStatus(422)
                ->assertJsonValidationErrors('body');
        }

        $html = '<script>alert("x")</script> & text';
        $this->actAsNoteUser($viewer)
            ->postJson('/api/notes/'.$note->id.'/comments', ['body' => $html])
            ->assertCreated()
            ->assertJsonPath('data.body', $html);

        $trimmed = $this->actAsNoteUser($viewer)
            ->postJson('/api/notes/'.$note->id.'/comments', ['body' => '  Trimmed body  '])
            ->assertCreated()
            ->assertJsonPath('data.body', 'Trimmed body');

        $this->assertSame($html, Comment::where('body', $html)->first()->body);
        $this->assertSame('Trimmed body', Comment::whereKey(new ObjectId($trimmed->json('data.id')))->first()->body);
    }

    public function test_replies_create_one_notification_but_self_replies_do_not(): void
    {
        [, $note] = $this->publishedNote();
        $parentAuthor = $this->createNoteUser();
        $replier = $this->createNoteUser();
        $parent = $this->createCommentRecord($note, $parentAuthor, ['body' => 'Parent comment body']);

        $replyId = $this->actAsNoteUser($replier)
            ->postJson('/api/notes/'.$note->id.'/comments', [
                'body' => 'Reply content',
                'parent_id' => (string) $parent->id,
            ])
            ->assertCreated()
            ->json('data.id');

        $notifications = Notification::where('user_id', new ObjectId((string) $parentAuthor->id))
            ->where('type', 'comment_reply')
            ->get();

        $this->assertCount(1, $notifications);

        $notification = $notifications->first();

        $this->assertSame('comment_reply:'.$replyId, $notification->dedupe_key);
        $this->assertSame((string) $note->id, $notification->data['note_id']);
        $this->assertSame($replyId, $notification->data['comment_id']);
        $this->assertStringNotContainsString('Parent comment body', $notification->body);

        $this->actAsNoteUser($parentAuthor)
            ->postJson('/api/notes/'.$note->id.'/comments', [
                'body' => 'Self reply',
                'parent_id' => (string) $parent->id,
            ])
            ->assertCreated();

        $this->assertSame(1, Notification::where('user_id', new ObjectId((string) $parentAuthor->id))
            ->where('type', 'comment_reply')
            ->count());
    }

    public function test_comment_creation_is_limited_per_minute_and_per_day(): void
    {
        [, $note] = $this->publishedNote();
        $user = $this->createNoteUser();

        config([
            'services.comments_per_minute' => 2,
            'services.comments_per_day' => 100,
        ]);

        $this->actAsNoteUser($user);

        $this->postJson('/api/notes/'.$note->id.'/comments', ['body' => 'Minute one'])->assertCreated();
        $this->postJson('/api/notes/'.$note->id.'/comments', ['body' => 'Minute two'])->assertCreated();
        $this->postJson('/api/notes/'.$note->id.'/comments', ['body' => 'Minute three'])->assertStatus(429);

        $dailyUser = $this->createNoteUser();

        config([
            'services.comments_per_minute' => 100,
            'services.comments_per_day' => 2,
        ]);

        $this->actAsNoteUser($dailyUser);

        $this->postJson('/api/notes/'.$note->id.'/comments', ['body' => 'Daily one'])->assertCreated();
        $this->postJson('/api/notes/'.$note->id.'/comments', ['body' => 'Daily two'])->assertCreated();
        $this->postJson('/api/notes/'.$note->id.'/comments', ['body' => 'Daily three'])->assertStatus(429);
    }

    public function test_listing_query_count_stays_constant_as_comments_grow(): void
    {
        [, $note] = $this->publishedNote();
        $author = $this->createNoteUser();
        $viewer = $this->createNoteUser();

        for ($index = 0; $index < 3; $index++) {
            $parent = $this->createCommentRecord($note, $author, ['body' => 'Initial parent '.$index]);

            for ($reply = 0; $reply < 2; $reply++) {
                $this->createCommentRecord($note, $author, [
                    'body' => 'Initial reply '.$index.'.'.$reply,
                    'parent_id' => new ObjectId((string) $parent->id),
                ]);
            }
        }

        $queries = 0;
        DB::listen(function ($query) use (&$queries): void {
            if ($query->connectionName === 'mongodb') {
                $queries++;
            }
        });

        $this->actAsNoteUser($viewer)
            ->getJson('/api/notes/'.$note->id.'/comments')
            ->assertOk();

        $firstCount = $queries;

        for ($index = 3; $index < 13; $index++) {
            $parent = $this->createCommentRecord($note, $author, ['body' => 'Added parent '.$index]);

            for ($reply = 0; $reply < 2; $reply++) {
                $this->createCommentRecord($note, $author, [
                    'body' => 'Added reply '.$index.'.'.$reply,
                    'parent_id' => new ObjectId((string) $parent->id),
                ]);
            }
        }

        $queries = 0;

        $this->getJson('/api/notes/'.$note->id.'/comments')->assertOk();

        $this->assertSame($firstCount, $queries);
    }

    public function test_comments_require_visible_published_notes_and_author_or_admin_rights(): void
    {
        [$owner, $note, $subject] = $this->publishedNote();
        $viewer = $this->createNoteUser();
        $admin = $this->createNoteUser('super_admin');
        $suspended = $this->createNoteUser('student', 'suspended');
        $hidden = $this->createNoteRecord($owner, $subject, ['status' => 'hidden']);
        $deleted = $this->createNoteRecord($owner, $subject, ['status' => 'deleted']);

        $this->getJson('/api/notes/'.$note->id.'/comments')->assertUnauthorized();
        $this->postJson('/api/notes/'.$note->id.'/comments', ['body' => 'Guest'])->assertUnauthorized();

        $this->actAsNoteUser($suspended)
            ->getJson('/api/notes/'.$note->id.'/comments')
            ->assertForbidden();

        $this->actAsNoteUser($suspended)
            ->postJson('/api/notes/'.$note->id.'/comments', ['body' => 'Suspended'])
            ->assertForbidden();

        $this->actAsNoteUser($viewer)
            ->getJson('/api/notes/'.$hidden->id.'/comments')
            ->assertNotFound();

        $this->actAsNoteUser($owner)
            ->getJson('/api/notes/'.$hidden->id.'/comments')
            ->assertOk();

        $this->actAsNoteUser($admin)
            ->getJson('/api/notes/'.$hidden->id.'/comments')
            ->assertOk();

        $this->actAsNoteUser($owner)
            ->postJson('/api/notes/'.$hidden->id.'/comments', ['body' => 'Hidden note comment'])
            ->assertNotFound();

        $this->actAsNoteUser($owner)
            ->getJson('/api/notes/'.$deleted->id.'/comments')
            ->assertNotFound();

        $this->actAsNoteUser($owner)
            ->postJson('/api/notes/'.$deleted->id.'/comments', ['body' => 'Deleted note comment'])
            ->assertNotFound();

        $comment = $this->createCommentRecord($note, $owner, ['body' => 'Permission comment']);
        $missing = str_repeat('a', 24);

        $this->actAsNoteUser($suspended)
            ->patchJson('/api/comments/'.$comment->id, ['body' => 'Suspended edit'])
            ->assertForbidden();

        $this->actAsNoteUser($suspended)
            ->deleteJson('/api/comments/'.$comment->id)
            ->assertForbidden();

        $this->actAsNoteUser($viewer)
            ->getJson('/api/notes/not-an-object-id/comments')
            ->assertNotFound();

        $this->actAsNoteUser($viewer)
            ->postJson('/api/notes/'.$missing.'/comments', ['body' => 'Missing note'])
            ->assertNotFound();

        $this->actAsNoteUser($viewer)
            ->patchJson('/api/comments/not-an-object-id', ['body' => 'Bad id'])
            ->assertNotFound();

        $this->actAsNoteUser($viewer)
            ->patchJson('/api/comments/'.$missing, ['body' => 'Missing'])
            ->assertNotFound();

        $this->actAsNoteUser($viewer)
            ->deleteJson('/api/comments/'.$missing)
            ->assertNotFound();
    }

    private function publishedNote(): array
    {
        $department = $this->createNoteDepartment();
        $semester = $this->createNoteSemester($department);
        $subject = $this->createNoteSubject($department, $semester);
        $owner = $this->createNoteUser();
        $note = $this->createNoteRecord($owner, $subject, ['title' => 'NTEST Comment Note']);

        return [$owner, $note, $subject];
    }

    /**
     * @param  array<string, mixed>  $overrides
     */
    private function createCommentRecord(Note $note, User $author, array $overrides = []): Comment
    {
        $createdAt = $overrides['created_at'] ?? now();
        $parentId = $overrides['parent_id'] ?? null;

        $comment = new Comment;
        $comment->fill(['body' => $overrides['body'] ?? 'Test comment']);
        $comment->forceFill([
            'note_id' => new ObjectId((string) $note->id),
            'user_id' => new ObjectId((string) $author->id),
            'parent_id' => $parentId === null ? null : new ObjectId((string) $parentId),
            'status' => $overrides['status'] ?? 'visible',
            'report_count' => $overrides['report_count'] ?? 0,
            'edited_at' => $overrides['edited_at'] ?? null,
            'created_at' => $createdAt,
            'updated_at' => $createdAt,
        ]);
        $comment->save();

        return $comment;
    }
}
