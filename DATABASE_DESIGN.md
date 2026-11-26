# NoteXchange: Database Design (approved)

Environment: Laravel 12.70.2, mongodb/laravel-mongodb 5.12.0, PHP 8.2.12, MongoDB PHP extension 1.21.0, MongoDB Server 8.2.11.

## 1. Rules
- MongoDB has no foreign keys. References are ObjectId; the backend validates them.
- Ratings, comments and upvotes are separate collections, never embedded in notes.
- Cached counters (view_count, rating_count, etc.) are updated with atomic $inc.
- Pagination on every list. created_at and updated_at on normal collections. audit_logs is append-only.
- College ID card images are stored in Cloudinary with the "authenticated" delivery type. The database stores only id_card_public_id, never a URL. ID cards are kept permanently (no automatic deletion). Only the Super Admin may view them, through short-lived signed URLs, and every view is written to audit_logs.
- Study PDF storage is undecided; private local disk by default. Store a private relative path, never a public URL.
- Points, badges and role/status fields are never user-editable and must not be mass-assignable.

## 2. Scope
Build now (core): users, departments, semesters, subjects, notes, ratings, comments, requests, request_upvotes, notifications, reports, audit_logs, sessions, settings.
Phase 2 (later): points_history, badges, user_badges, note_views, note_downloads. password_reset_tokens and personal_access_tokens only if needed later (SPA cookie auth does not need tokens).

## 3. Collections

### users
| Field | Type | Required | Note |
|---|---|---|---|
| _id | ObjectId | yes | |
| name | string | yes | |
| email | string | yes | lowercase, unique |
| password | string | yes | hash only |
| enrollment_number | string | students | uppercase, unique sparse |
| department_id | ObjectId | students | ref departments |
| semester_id | ObjectId | students | ref semesters |
| role | string | yes | super_admin, moderator, student |
| status | string | yes | pending, approved, rejected, suspended |
| id_card_public_id | string | optional | Cloudinary public_id |
| id_card_storage | string | optional | value: cloudinary |
| id_card_mime | string | optional | |
| id_card_size | int | optional | bytes |
| id_card_hash | string | optional | SHA-256 |
| id_card_uploaded_at | date | optional | |
| rejection_reason | string | optional | required when rejected |
| suspension_reason | string | optional | required when suspended |
| status_changed_at | date | optional | |
| approved_by, approved_at | ObjectId, date | optional | |
| rejected_by, rejected_at | ObjectId, date | optional | |
| suspended_by, suspended_at | ObjectId, date | optional | |
| points_total | int | yes | default 0, backend-only cache |
| last_login_at | date | optional | |
| email_verified_at | date | optional | |
| remember_token | string | optional | |
| created_at, updated_at | date | yes | |

Rules: login only when status = approved. Suspended users keep data but cannot log in. A rejected student may correct and resubmit with the same account.

### departments
_id, code (string, unique, e.g. BCA, BCOM), name, is_active (bool, default true), sort_order (int), created_by (ObjectId, optional), created_at, updated_at.

### semesters
_id, department_id (ObjectId), number (int), label (string), is_active, sort_order, created_by, created_at, updated_at. Unique: (department_id, number).

### subjects
_id, department_id, semester_id, code (string), name, description (optional), is_active, created_by, suggested_by (ObjectId, optional, null for admin-created), suggestion_status (string, optional, null for admin-created; pending/approved/rejected otherwise), created_at, updated_at. Unique: (department_id, semester_id, code). Index: { suggestion_status: 1, created_at: -1 }. A suggested subject is created with is_active=false. Pending and rejected suggestions are not returned by GET /api/subjects and cannot be used for uploads.

### settings
_id, key (string, unique), value (mixed), group (optional), description (optional), updated_by (optional), created_at, updated_at. Examples: points rules, upload size limit, allowed MIME types.

### sessions (created by the Laravel MongoDB session driver)
_id (string), user_id (optional), ip_address, user_agent, data (string), time (int), expires_at (date). TTL index on expires_at (expire after 0) if the session handler supports it.

### notes
| Field | Type | Required | Note |
|---|---|---|---|
| title | string | yes | |
| description | string | optional | |
| department_id, semester_id, subject_id | ObjectId | yes | |
| material_type | string | yes | mid_sem, end_sem, important_questions, assignments, general_notes |
| tags | array of string | optional | about 10 max |
| professor_name | string | optional | |
| academic_year | string | yes | e.g. 2025-26 |
| uploader_id | ObjectId | yes | ref users |
| file_disk, file_path | string | yes | private path |
| file_hash | string | yes | SHA-256, indexed, not unique |
| file_size, page_count | int | yes / optional | |
| mime_type, original_filename | string | yes / optional | |
| status | string | yes | published, hidden, removed, deleted |
| duplicate_status | string | yes | none, suspected, confirmed, dismissed |
| duplicate_of_id, version_of_id | ObjectId | optional | |
| version_number | int | optional | |
| download_count, view_count, comment_count, rating_count, rating_sum, report_count | int | yes | cached counters |
| rating_average | float | yes | cached |
| subject_name, uploader_name | string | optional | denormalized search helpers |
| published_at, hidden_at, removed_at | date | optional | |
| hidden_by, removed_by | ObjectId | optional | |
| moderation_reason | string | optional | |
| created_at, updated_at | date | yes | |

Notes are published immediately; admin or moderator can hide or restore.

### ratings
_id, note_id, user_id, value (int 1 to 5), status (active, hidden, removed), created_at, updated_at. Unique: (note_id, user_id). A user cannot rate their own note.

### comments
_id, note_id, user_id, parent_id (optional, for replies), body, status (visible, hidden, removed, deleted), report_count, edited_at (optional), created_at, updated_at.

### requests
_id, requester_id, department_id, semester_id, subject_id, topic, description (optional), status (open, fulfilled, closed, removed), upvote_count, fulfilled_note_id, fulfilled_by, fulfilled_at, closed_at, removed_by, removal_reason (all optional), created_at, updated_at.

### request_upvotes
_id, request_id, user_id, created_at. Unique: (request_id, user_id).

### notifications
_id, user_id, type, title, body, data (object, optional), read_at (null means unread), dedupe_key (optional), created_at, updated_at.
Types: registration_approved, registration_rejected, request_fulfilled, request_removed, comment_reply, report_resolved, note_hidden, note_restored, user_suspended, subject_approved, subject_rejected.

### reports
_id, reporter_id, target_type (note, comment), target_id, target_owner_id (optional), reason (duplicate, irrelevant, misleading, inappropriate, spam, other), details (optional), status (pending, under_review, resolved, dismissed), resolution (none, no_action, content_hidden, content_removed, user_warned, user_suspended), resolution_note, handled_by, handled_at, created_at, updated_at. Only notes and comments can be reported.

### audit_logs (append-only)
_id, actor_id (null for system), actor_role, action, target_type, target_id, before (object), after (object), ip_address, user_agent, created_at.
Actions include: user_approved, user_rejected, user_suspended, user_reactivated, id_card_viewed, note_hidden, note_restored, note_deleted, comment_hidden, report_resolved, role_changed, master_data_changed, settings_changed. Never store passwords, secrets or ID card images in audit logs.

## 4. Indexes

### Unique
- users: { email: 1 }; { enrollment_number: 1 } sparse
- departments: { code: 1 }
- semesters: { department_id: 1, number: 1 }
- subjects: { department_id: 1, semester_id: 1, code: 1 }
- settings: { key: 1 }
- ratings: { note_id: 1, user_id: 1 }
- request_upvotes: { request_id: 1, user_id: 1 }
- reports: { reporter_id: 1, target_type: 1, target_id: 1 } partial, only while status is pending or under_review

### Query
- users: { status: 1, created_at: -1 }; { department_id: 1, semester_id: 1, status: 1 }; { role: 1, status: 1 }; { points_total: -1, _id: 1 }
- departments: { is_active: 1, sort_order: 1 }
- semesters: { department_id: 1, is_active: 1 }
- subjects: { department_id: 1, semester_id: 1, is_active: 1 }
- notes: { status: 1, department_id: 1, semester_id: 1, subject_id: 1, created_at: -1 }; { status: 1, download_count: -1 }; { status: 1, rating_average: -1 }; { uploader_id: 1, created_at: -1 }; { file_hash: 1 }; { tags: 1 }; { version_of_id: 1 }; one text index on title, description, tags, professor_name, subject_name, uploader_name
- ratings: { note_id: 1, status: 1 }
- comments: { note_id: 1, status: 1, created_at: 1 }; { parent_id: 1 }; { user_id: 1, created_at: -1 }
- requests: { status: 1, department_id: 1, semester_id: 1, created_at: -1 }; { requester_id: 1, created_at: -1 }; { subject_id: 1, status: 1 }; { upvote_count: -1 }
- notifications: { user_id: 1, read_at: 1, created_at: -1 }
- reports: { status: 1, created_at: 1 }; { target_type: 1, target_id: 1 }
- audit_logs: { created_at: -1 }; { actor_id: 1, created_at: -1 }; { target_type: 1, target_id: 1 }; { action: 1, created_at: -1 }
- sessions: { expires_at: 1 } TTL; { user_id: 1 }

Notes: MongoDB unique indexes treat missing fields as null, so optional unique fields use sparse or partial indexes. Email and enrollment number are normalized (lowercase and uppercase) before saving. Only one text index is allowed per collection. Create indexes through migrations, not by hand in Compass.

## 5. Relationships
departments to semesters, subjects, users, notes, requests (1 to many). semesters to subjects, users, notes, requests. subjects to notes, requests. users to notes, ratings, comments, requests, request_upvotes, notifications, reports. notes to ratings, comments. comments to comments (parent_id). requests to request_upvotes; requests.fulfilled_note_id points to one note. reports point to a note or comment through target_type and target_id.

## 6. Authentication notes (Sanctum SPA cookie auth)
- Sessions are stored server-side in the MongoDB sessions collection (SESSION_DRIVER=mongodb). The browser only holds the session cookie. Do not store tokens in localStorage.
- Frontend and backend must use the same host style (localhost, not 127.0.0.1).
- Default Laravel SQL-style migrations (users, cache, jobs, personal_access_tokens) must NOT be run. Use only the project's own MongoDB index migrations, with php artisan migrate --path.
- MongoDB queries: no SQL joins; use aggregation pipelines for leaderboards. The local server is standalone, so avoid multi-document transactions; use atomic $inc, unique indexes and idempotency keys.