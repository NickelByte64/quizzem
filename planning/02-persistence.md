# 02 – Persistence (SQLite)

Game state survives restarts. Shows live in a database. Built so a later hosted web app needs few changes.

## Decisions
- **`node:sqlite`** (built into Node): no native module, works in a one-file app
  - Node 24.21 prints no experimental warning; if a later version does → `--disable-warning=ExperimentalWarning`
- **Hand-written SQL**, no query helper: 4 tables, no ORM needed; Postgres later = second repository implementation
- **Running state** = one JSON column per match, saved ≤ 250 ms after a change + on shutdown
- **Shows** = tables (shows, teams, games)
- **Media** = files in `<dataDir>/media`, never in the DB (→ 05)
- **Data dir**: `%APPDATA%\Quizzem`, `~/Library/Application Support/Quizzem`, `~/.local/share/quizzem`
  - `QUIZZEM_DATA_DIR` overrides; `QUIZZEM_DB` sets the DB file (`:memory:` for tests)
  - Dev: `pnpm dev` loads `backend/.env.development` → `backend/.data/` (gitignored)
- **Dropped** `pg`, `typeorm`, `@nestjs/typeorm`

## Web-app ready (rules from now on)
- Everything keyed by `matchId` (+ short `roomCode` later), never a single global show
- DB access only through `ShowRepository` / `MatchRepository` (abstract classes = DI tokens, async)
- Portable SQL only: `TEXT` UUIDs, `INTEGER` epoch ms, JSON stored as `TEXT`
- Media behind a `MediaStore` interface (disk now, S3-like later)

## Schema (v1)
```
shows    (id, title, created_at, updated_at)
teams    (show_id, id, position, name, color)
games    (id, show_id, position, title, description, type, config_json)
matches  (id, show_id, state_json, started_at, updated_at, ended_at)
schema_migrations (version, applied_at)
```
- `match` = one played game night of a show; players live in `state_json` for now
- Migrations: `src/db/migrations.ts`, append-only

## Code
- `src/db/` – `sqlite.ts` (open + migrate), `repositories.ts` (interfaces), `sqlite-repositories.ts`, `db.module.ts`
- `src/show/show.service.ts` – rules only; `load(state)`, `initialState(show)`
- `src/show/match.service.ts` – restore open match on start, save on change, flush on shutdown, `newMatch()`
- `host:resetShow` → `host:newMatch` (old match ends and stays in the DB, players stay)

## Steps
- [x] `DbModule`: DB in data dir, numbered migrations, `:memory:` for tests
- [x] Repositories (hand-written SQL)
- [x] Seed: import `data/show.json` if no show exists
- [x] `MatchService`: load open match on start, save on change, flush on shutdown
- [x] Host: "New match"
- [x] Tests: repositories, restart keeps scores + players, auto-save, new match (16 total)
- [x] Real restart: hard kill → state back, phone recognised
- [x] Remove Postgres/TypeORM deps

## Later (not this step)
- Show editor + pick show for a new match → [04](04-show-editor.md)
- Media + export/import `.zip` → [05](05-media-sharing.md)
- Results history → [06](06-history.md)
- Web app: rooms, accounts, Postgres → [XX](XX-web-app.md)
