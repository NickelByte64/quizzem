# 11 – Web app (optional)

Hosted version: anyone opens a URL, hosts a show, friends join with a room code.
Only if wanted after the desktop app (08). The rules from 02 keep this mostly additive.

## What changes
- **Rooms**: many matches at once
  - `MatchRegistry` holds one `ShowService` per open match; `roomCode` (e.g. 4 letters) → `matchId`
  - Sessions bound to a room; broadcasts only inside the room
  - `/play/ABCD`, `/screen/ABCD`; idle rooms unloaded from memory after a while
- **Accounts instead of PIN**: hosts sign in (e.g. email magic link or OAuth); shows belong to an account
  - Players stay anonymous (name + `playerId`)
- **Postgres**: `PgShowRepository`, `PgMatchRepository` behind the same interfaces; same migrations in Postgres SQL
- **Media**: `S3MediaStore` (or compatible) behind `MediaStore`
- **Security/limits**: rate limits on join/buzz/upload, max rooms per account, upload quotas, HTTPS/WSS

## Steps
- [ ] Rooms + `MatchRegistry` (also works on desktop: still one room)
- [ ] Auth module, `owner_id` on shows – migration
- [ ] Postgres repositories + config switch (`DATABASE_URL` → Postgres, else SQLite)
- [ ] S3 media store
- [ ] Deploy: one container, Postgres + object storage managed; single instance first (WebSockets need sticky sessions to scale out)

## Open
- Hosting provider and cost
- Free for everyone or limits/paid?
