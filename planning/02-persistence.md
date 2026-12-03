# 02 – Persistence (SQLite)

Game state survives restarts. Shows live in a database. Built so a later hosted web app needs few changes.

## Decisions
- **`node:sqlite`** (built into Node): no native module, works in a one-file app
  - Experimental in Node 24 → hide its warning with `--disable-warning=ExperimentalWarning`
- **Running state** = one JSON column per match, saved on change (at most every 250 ms + on shutdown)
- **Shows** = tables (shows, teams, games)
- **Media** = files in `<dataDir>/media`, never in the DB
- **Data dir**: `%APPDATA%\Quizzem`, `~/Library/Application Support/Quizzem`, `~/.local/share/quizzem`; `QUIZZEM_DATA_DIR` overrides
- **Drop** `pg`, `typeorm`, `@nestjs/typeorm`

## Web-app ready (rules from now on)
- Everything keyed by `matchId` (+ short `roomCode` later), never a single global show
- DB access only through repositories (`ShowRepository`, `MatchRepository`); a Postgres version swaps in
- Portable SQL only: `TEXT` UUIDs, `INTEGER` epoch ms, JSON stored as `TEXT`
- Media behind a `MediaStore` interface (disk now, S3-like later)
- Query helper must support SQLite **and** Postgres (check Kysely/Drizzle for `node:sqlite`; else hand-written SQL)

## Schema (v1)
```
shows    (id, title, created_at, updated_at)
teams    (id, show_id, position, name, color)
games    (id, show_id, position, title, description, type, config_json)
matches  (id, show_id, state_json, started_at, updated_at, ended_at)
schema_migrations (version, applied_at)
```
- `match` = one played game night of a show; players live in `state_json` for now

## Steps
- [ ] `DbModule`: open DB in data dir, numbered migrations in code, `:memory:` for tests
- [ ] Repositories + choose query helper
- [ ] Seed: import `data/show.json` if no show exists
- [ ] `ShowService` per match: load active match on start, save on change, flush on shutdown
- [ ] Host: "New match" (fresh state) vs continue; reset = new match
- [ ] Tests: repositories, restart keeps scores + players (phones reconnect without re-joining)
- [ ] Remove Postgres/TypeORM deps

## Later (not this step)
- Show editor, export/import `.zip` (show.json + media) → 04
- Results history across matches
- Web app: rooms, accounts instead of PIN, Postgres → 06
