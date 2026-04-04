# LoveAce

Find your perfect match on and off the court. A tennis-themed dating app with sign up, discovery (swipe), matches, and messaging — full backend included.

## Design

- **Welcome** – “Find Your Perfect Match On & Off the Court” with Sign Up (green) and Log In (blue)
- **Sign Up / Log In** – Email/password auth with name, age, location, level
- **Discovery** – Player cards with “Game, Set, Match!”, like (heart) and pass (X)
- **Find Players** – Skill level slider (e.g. 3.5), Casual Games / Serious Matches toggles
- **Matches** – List of matches with Messages tab for conversations
- **Chat** – One-on-one messaging with matched users
- **Match highlight** – “It’s a Perfect Match!” modal with “Start Chatting”

Colors: greens, blue, yellow (tennis ball), red (like). Card-based layout, rounded corners.

## Run locally

### One command (backend serves frontend)

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

Then open **http://localhost:4000** in your browser. The app and API run on the same port.

Optional: seed sample users (password: `password123`):

```bash
cd backend && npm run seed
```

### Or: frontend and backend separately

- **Backend:** `cd backend && npm install && npm run dev` (API at http://localhost:4000)
- **Frontend:** from project root run `npx serve . -p 3000` and open http://localhost:3000 (set `window.API_BASE = 'http://localhost:4000/api'` if needed)

### 3. First use

- Click **Sign Up**, fill name, email, password (min 8 characters) and optionally age, location, level; submit.
- Use **Discover** to see other players; **♥** = like, **✕** = pass. Mutual likes create a match and show “Match Highlight!”.
- Open **Matches** to see matches and **Messages** to open conversations; use **Start Chatting** from the match modal or from a match/message row. Use **Unmatch** to remove a match (no new messages after that).
- **Profile** (bottom nav or ☰ menu): edit profile, change password, or delete account.

## Stripe (payments)

To accept real payments for Premium:

1. Get a **Secret key** from [Stripe Dashboard → API keys](https://dashboard.stripe.com/apikeys) (use Test mode while developing).
2. In `backend/.env` set:
   - `STRIPE_SECRET_KEY=sk_test_...`
   - `FRONTEND_URL=http://localhost:4000`
3. Run `npm install` in `backend` (adds the `stripe` package), then restart the server.

Users will see **Pay with Stripe** at checkout and be redirected to Stripe to pay. Full steps: **[backend/STRIPE.md](backend/STRIPE.md)**.

## Security & production

- **Rate limiting:** Auth endpoints 30 req/15 min; general API 200 req/15 min.
- **Helmet** for security headers; **CORS** restricted to `FRONTEND_URL` when `NODE_ENV=production`.
- **Validation:** Email format, password min 8 chars, max lengths for bio (500), messages (2000), names (50).
- **Passwords:** Bcrypt hashing; reset and change-password use one-time token / current-password check.
- **JWT:** Set `JWT_SECRET` in production (long random string, e.g. `openssl rand -hex 32`).
- Copy `backend/.env.example` to `backend/.env` and set `NODE_ENV=production`, `JWT_SECRET`, `FRONTEND_URL` for production.

## Tech

- **Frontend:** HTML, CSS, vanilla JS. No build step.
- **Backend:** Node.js, Express, SQLite (better-sqlite3), JWT auth, bcrypt, Stripe (optional), helmet, express-rate-limit.
- **API:** `/api/auth/*` (signup, login, forgot/reset password, change-password), `/api/users/me` (GET, PATCH profile, DELETE account), `/api/discovery`, `/api/likes`, `/api/passes`, `/api/matches` (GET, DELETE unmatch), `/api/messages/*`, `/api/checkout/*`.
