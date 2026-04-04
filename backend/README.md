# TennisMatch Backend API

REST API for the TennisMatch dating app: auth, profiles, discovery, likes, matches, chat, and activity.

## Setup

```bash
cd backend
cp .env.example .env
# Edit .env and set JWT_SECRET for production
npm install
```

## Run

```bash
npm start
# or with auto-reload
npm run dev
```

API base URL: `http://localhost:4000` (or `PORT` from `.env`).

## Seed data (optional)

Creates 7 users, sample matches, messages, and activity so you can test the frontend:

```bash
npm run seed
```

- **Login:** any user with email `mike@example.com` … `marcus@example.com`, password `password123`.
- User IDs 1–7; Mike = 1, John = 2, Emily = 3, Melissa = 4, etc.
- Matches: 1–2, 1–3. Messages between 1 and 2.

## API Reference

All authenticated routes require header: `Authorization: Bearer <token>`.

### Auth (no token)

| Method | Path | Body | Description |
|--------|------|------|-------------|
| POST | `/api/auth/signup` | `{ email, password, name, gender?, age? }` | Register; creates user + profile. Requires email verification (returns `{ requires_verification: true }`). |
| POST | `/api/auth/login` | `{ email, password }` | Returns `{ token, user }`. |

| GET | `/api/auth/verify-email` | `token` query param | Verifies email using token; user can sign in after successful verification. |

### Users / profile

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/users/me` | Current user + profile (requires auth). |
| PATCH | `/api/users/me/profile` | Update profile. Body: `display_name`, `age`, `gender`, `bio`, `usta_level`, `location`, `photo_url`, `looking_for`, `tags` (array). |

### Discovery

| Method | Path | Query | Description |
|--------|------|-------|-------------|
| GET | `/api/discovery` | `location`, `level`, `age_min`, `age_max`, `limit`, `offset` | Profiles you haven’t liked yet (auth). |

### Likes

| Method | Path | Body | Description |
|--------|------|------|-------------|
| POST | `/api/likes` | `{ to_user_id }` | Like a user; creates match if mutual (auth). |
| DELETE | `/api/likes/:to_user_id` | — | Remove like (auth). |

### Matches

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/matches` | List your matches with profile info (auth). |

### Messages

| Method | Path | Body | Description |
|--------|------|------|-------------|
| GET | `/api/messages/conversations` | — | List conversations (last message, other user profile) (auth). |
| GET | `/api/messages/:other_user_id` | — | Messages with that match (auth). |
| POST | `/api/messages` | `{ receiver_id, body }` | Send message (only to matches) (auth). |

### Activity

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/activity` | Feed of likes, matches, messages for current user (auth). |
| DELETE | `/api/activity/:id` | Dismiss one activity (auth). |

### Health

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/health` | `{ ok: true }`. |

## Frontend integration

1. After login/signup, store `token` and send it on every request:
   ```js
   fetch(url, { headers: { 'Authorization': 'Bearer ' + token } })
   ```
2. Base URL: `http://localhost:4000` (or your deployed API).
3. Discovery: `GET /api/discovery` for swipe stack.
4. Like: `POST /api/likes` with `{ to_user_id }`.
5. Matches: `GET /api/matches`.
6. Chat: `GET /api/messages/conversations`, `GET /api/messages/:id`, `POST /api/messages`.
7. Activity: `GET /api/activity`.

Database is SQLite (`tennismatch.db` in the backend folder). No separate DB server needed.
