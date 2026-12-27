# 📚 NoteXchange

> A verified, college-only platform where students share exam-ready notes, request missing material and earn recognition for helping their classmates.

🎓 Built for **Vimal Tormal Poddar BCA & Commerce College** (BCA and B.Com., all semesters).

## 💡 Why NoteXchange?

Exam notes end up scattered across WhatsApp groups and personal drives. Right before exams, students waste hours hunting for reliable material. NoteXchange brings everything into one searchable, verified place and rewards the students who share the most useful notes.

## ✨ Features

### 🧑‍🎓 For students
- 🪪 Registration with a college ID card; an admin approves the account before the first login
- 📖 Notes library: upload PDFs, search, filter by department, semester, subject, material type and tags, sort by newest, most downloaded or highest rated
- 👀 In-browser PDF preview and download
- 🔁 Duplicate detection (SHA-256): the same file uploaded again is grouped under the original upload as a copy
- ⭐ Ratings (1 to 5 stars) and 💬 threaded comments
- 🙋 Request board: ask for notes you cannot find, upvote requests, fulfil a request with your own note
- 🏷️ Subject suggestions when a subject is missing from the list
- 🔔 Notifications (bell with unread count, mark as read)
- 🏆 Leaderboard (college, department and subject; all time or last 30 days), points, badges and a personal progress page
- 🌗 Light, dark and system theme

### 🛡️ For admins
- ✅ Registration approvals: view the ID card privately, approve, reject with a reason, suspend and reactivate
- 🗂️ Subject management and review of student suggestions
- 🧹 Moderation: remove requests, delete notes and comments, with an 🧾 audit log of admin actions

## 🎯 Points and badges

| Action | Points |
|---|---|
| 📤 Upload an original note | +10 |
| ⭐ 4 or 5 star rating on your original note | +2 each (3 stars: +1), at most 40 points per note |
| 🙋 Fulfil a note request | +15 |
| 📄 Copy of an existing file | no points |
| 🗑️ Deleted or removed content | its points are reversed |

🏅 Badges: **Exam Savior** (fulfilled 3 requests), **Consistent Contributor** (uploads in 3 different weeks) and **Subject Expert** (at least 3 well-rated notes in one subject). Points are calculated on the server only, from an append-only history.

## 🛠️ Tech stack

| Layer | Technology |
|---|---|
| 🎨 Frontend | React (Vite), Tailwind CSS, React Router |
| ⚙️ Backend | Laravel 12 REST API, Laravel Sanctum (cookie-based SPA authentication) |
| 🗄️ Database | MongoDB (mongodb/laravel-mongodb) |
| ☁️ Files | Cloudinary (ID cards, authenticated delivery) and private local storage (note PDFs) |
| 🧪 Tests | PHPUnit feature tests (over 150 backend tests) |

## 🔒 Security highlights

- 🪪 ID cards are stored in Cloudinary with authenticated delivery; the database keeps only the asset id, and only the Super Admin can view a card (streamed through the backend, every view is audit logged)
- 🛡️ Server-side role checks on every admin endpoint; a suspended user loses access immediately
- 🍪 Sessions stored in MongoDB, CSRF protection, rate limits on login, registration, uploads and comments
- 📄 PDFs are validated by their real content, stored privately and streamed only to authorised users
- ✅ Strict input validation, all user text is rendered as plain text, API responses expose only safe fields
- 🧾 Append-only audit log and points history

## 📁 Project structure

```
NoteXchange/
├── backend/             Laravel 12 API
├── frontend/            React + Vite application
├── SRS.md               Software requirements
├── DATABASE_DESIGN.md   MongoDB collections and indexes
└── README.md
```

## 🚀 Getting started

### 📋 Prerequisites
- 🐘 PHP 8.2 with the MongoDB extension (developed on PHP 8.2.12), Composer 2
- 🍃 MongoDB server (developed on 8.2)
- 🟢 Node.js and npm (developed on Node 24)
- ☁️ A free Cloudinary account

### ⚙️ Backend

```powershell
cd backend
composer install
copy .env.example .env
php artisan key:generate
```

Edit `backend/.env` and set at least:

```
APP_URL=http://localhost:8000
DB_CONNECTION=mongodb
DB_HOST=127.0.0.1
DB_PORT=27017
DB_DATABASE=notexchange
SESSION_DRIVER=mongodb
SESSION_CONNECTION=mongodb
SESSION_TABLE=sessions
SESSION_LIFETIME=120
SESSION_ENCRYPT=true
SESSION_DOMAIN=localhost
SESSION_SECURE_COOKIE=false
SESSION_SAME_SITE=lax
SANCTUM_STATEFUL_DOMAINS=localhost:5173
CACHE_STORE=file
QUEUE_CONNECTION=sync
FILESYSTEM_DISK=local
CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>
```

Create the collections and indexes. Run only the project's own migration files; the default Laravel SQL-style migrations (users, cache, jobs, personal access tokens) are intentionally skipped, so do not run a plain `php artisan migrate`:

```powershell
Get-ChildItem database\migrations\*.php | Where-Object { $_.Name -notmatch '^0001_01_01_|personal_access_tokens' } | Sort-Object Name | ForEach-Object { php artisan migrate --path="database/migrations/$($_.Name)" --force }
```

Seed the base data, create the first admin and start the server:

```powershell
php artisan db:seed --class=MasterDataSeeder
php artisan db:seed --class=BadgeSeeder
php artisan app:create-super-admin
php artisan serve --host=localhost --port=8000
```

`MasterDataSeeder` creates BCA and B.Com. with semesters 1 to 6 as development sample data; confirm the real structure with the college. `SampleSubjectsSeeder` adds optional sample subjects for development only.

### 🎨 Frontend

```powershell
cd frontend
npm install
npm run dev
```

🌐 Open <http://localhost:5173> (use `localhost`, not `127.0.0.1`, so that cookies work).

### 🧪 Tests

```powershell
cd backend
php artisan test
```

The tests use a separate database (`notexchange_test`) and refuse to run against the main one.

## 🗺️ Roadmap

- 🚩 Reports and a moderator (CR) role
- 🌍 Deployment with a production configuration
- 🔎 PDF text search and duplicate matching beyond identical files
- 🎓 Scholarship programme for top contributors (future idea)
- 🏫 Support for more colleges

## 👩‍💻 Author

Gurav Komal, BCA, Vimal Tormal Poddar BCA & Commerce College
