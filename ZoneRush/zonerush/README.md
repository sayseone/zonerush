# ZoneRush

A Free Fire tournament platform: hosts create brackets, players form guild-gated teams, and room IDs drop automatically 20 minutes before kickoff.

Built with **Next.js 14 (App Router) + Supabase** — Postgres, Auth, Storage and Row Level Security.

---

## What it does

**Accounts**
- Email/password signup with mandatory email verification
- Password reset by email
- Profile with picture, display name (letters only), in-game name and Free Fire UID
- One Free Fire UID can only ever be linked to one account

**Tournaments**
- Battle Royale Solo (50 players) / Duo (25 teams) / Squad (12 or 13 teams)
- Clash Squad 4v4 (2 teams)
- Name, mode, map, date/time, slot count, entry fee, rules, prize description
- Optional payment QR; the host approves every entry manually
- Room ID + password, released automatically 20 minutes before start

**Teams & guilds**
- Duo / Squad / CS players create or join a team
- **A player can only join a team that already has someone from their guild**
- Guilds are invite-only, level up on activity and unlock more member slots

**Results**
- Only the creator can publish 1st (required), 2nd and 3rd
- Publishing notifies every approved player and awards guild XP

**Notifications**
- Native web push (service worker + VAPID) and email
- Fired for: new tournament, entry request, joining confirmed/declined, room details released, match reminder, results

---

## The rules live in the database

Business rules are enforced in Postgres, not just in React. Even a forged request from a signed-in user hits these:

| Rule | Mechanism |
| --- | --- |
| No over-booking | `enforce_entry_rules()` takes `SELECT … FOR UPDATE` on the tournament row, then counts occupied team slots |
| No duplicate UIDs | Global unique index on `profiles.game_uid` **plus** a per-tournament partial unique index on `tournament_entries (tournament_id, game_uid)` |
| Guild-gated teaming | Same trigger rejects a join when the target team holds no guildmate |
| Team size cap | `team_size = max_team_size` check inside the same locked transaction |
| Creator can't join their own bracket | Trigger check |
| Only the host publishes results | `rpc_set_results()` verifies `creator_id = auth.uid()` |
| Room details hidden until T-20 | `room_details()` returns `NULL`s until `now() >= starts_at - 20 min`, and only for approved players + the host |
| Read-only profile fields | `profiles_guard()` reverts any column a normal user may not change |
| Rate limits | `rpc_rate_limit()` — atomic fixed-window counters in Postgres |

### Verified behaviour

These were driven through SQL during development and reproduced in the browser smoke suite:

```
guildless player joins a Nova team   -> GUILD_REQUIRED
rival-guild player joins Nova team   -> GUILD_MEMBER_REQUIRED
5th player joins a 4-player squad    -> TEAM_FULL
3rd team in a 2-slot CS bracket      -> TOURNAMENT_FULL
the host creates a team in own event -> CREATOR_CANNOT_JOIN
non-host publishes results           -> ONLY_CREATOR
room ID at T-2h (approved player)    -> null / released = false
room ID at T-10m (approved player)   -> visible
room ID at T-10m (outsider)          -> null
```

---

## Security

- Passwords hashed by Supabase Auth (bcrypt); the app never sees them
- Email verification enforced in middleware (verify-email gate before anything else)
- Password reset via single-use emailed token
- **Server-side authorisation on every mutation** — server actions re-check ownership, then RPCs re-check again in SQL
- Row Level Security on all 12 tables, with `SECURITY DEFINER` helpers to avoid policy recursion
- Private storage buckets; images are served through short-lived signed URLs
- Uploads: 5 MB ceiling, JPG/PNG/WebP only, and the **magic bytes are sniffed** so a renamed binary is rejected
- CSRF: Next.js Server Action origin checks + explicit `assertSameOrigin()` + `SameSite` cookies
- Rate limits on signup, login, password reset, joins, invites, uploads and results
- `service_role` key is only ever imported by server-only modules

---

## Running it

```bash
npm install
cp .env.example .env.local   # fill in your Supabase keys
npm run dev                  # http://localhost:3000
```

### Environment

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public key (RLS applies) |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key for notifications |
| `NEXT_PUBLIC_SITE_URL` | Used in auth + email redirect links |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Web push (`npx web-push generate-vapid-keys`) |
| `VAPID_SUBJECT` | `mailto:` contact for push |
| `RESEND_API_KEY` | Optional — enables real email delivery |
| `EMAIL_FROM` | Sender address |
| `CRON_SECRET` | Bearer token for `/api/cron/reminders` |

### Database

Migrations live in `supabase/migrations/` and are already applied to the connected project:

```
0001_init.sql              schema, rules, RPCs, RLS, storage buckets
0002_ratelimit.sql         Postgres-backed rate limiter
0003_roster.sql            public-safe roster projection
0004_fix_rls_recursion.sql RLS helper functions
```

Apply with the Supabase CLI or `psql "$DATABASE_URL" -f <file>`.

### Seed demo data

```bash
node scripts/seed.mjs
```

Creates 8 players, 2 guilds and 5 tournaments (open, full, pending-approval and finished-with-results).

**Demo login:** `host@zonerush.gg` / `ZoneRush@2026`

Other players use the same domain and password: `aarav@`, `ishita@`, `rohan@`, `kabir@`, `meera@`, `dev@`, `sana@`. `sana@` has no guild — use her to watch the guild rule block a join.

---

## Scheduled jobs

`/api/cron/reminders` should run **every 5 minutes**. It:

1. releases room details and notifies approved players at T-20
2. sends the "starts soon" reminder
3. prunes rate-limit buckets and old email rows

`vercel.json`:

```json
{ "crons": [{ "path": "/api/cron/reminders", "schedule": "*/5 * * * *" }] }
```

The route requires `Authorization: Bearer $CRON_SECRET`.

---

## Email

Supabase handles verification and reset mail. Everything else (new tournament, confirmations, room drops, results) is queued in `email_outbox` and sent through Resend when `RESEND_API_KEY` is set; otherwise rows are marked `skipped` so nothing is lost silently.

> The built-in Supabase SMTP is rate-limited to a couple of messages per hour and only delivers to project members. Add a custom SMTP provider in **Authentication → Emails** before going live.

---

## Testing

```bash
node scripts/smoke.mjs
```

Drives a real Chromium session through the critical journeys: login, browsing, approving entries, saving room details, room-release visibility for participants vs outsiders, the guild rule, and mobile layout. Screenshots land in `.shots/`.

---

## Assets

The ZoneRush logo and app icons are original. The landing hero and auth poster are Free Fire key art sourced from the web for demo purposes — replace with licensed or original artwork before any commercial use.
