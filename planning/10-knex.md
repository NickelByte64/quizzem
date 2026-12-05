# 10 – Knex: one schema for SQLite and Postgres

Goal: one set of migrations and queries; SQLite in the one-file app, Postgres in the web app (XX). Switch by config.

## Catch: Knex has no `node:sqlite` driver
- Knex's SQLite clients need **native addons** (`better-sqlite3`, `sqlite3`)
- A SEA can't load `.node` files from inside the exe: they must be written to disk first, and built per OS/Node version
- **Choice**
  - **A (chosen)**: own small Knex client on `node:sqlite` (`DatabaseSync`): subclass Knex's better-sqlite3 client, swap the driver for a ~40-line adapter. No native code, exe stays as today
  - B: `better-sqlite3` + `nativeBinding`: embed the `.node` file, extract to the data dir on start. Battle-tested driver, but per-OS binaries and more build steps
- Alternative to Knex: **Kysely** (typed queries, own Migrator, built-in Postgres dialect). Same `node:sqlite` gap (community dialect, v0.1). Not worth switching for

## Design
- `core/db/`
  - `knex.ts`: `DATABASE_URL` set → `pg`, else SQLite file in the data dir (`:memory:` for tests)
  - `node-sqlite.client.ts`: client from A (WAL + foreign keys on open)
  - `migrations/`: Knex migrations as TS modules in code (no files read at runtime → works in the SEA via a custom `migrationSource`)
- Repositories take `Knex` instead of `DatabaseSync`; same abstract classes, one implementation (`KnexShowRepository`, …) instead of `Sqlite…`
- `transaction()` → `knex.transaction(trx => …)`
- **Portable types**: ids `string`, times `bigInteger` (epoch ms is too big for Postgres `integer`), JSON as `text` (later `jsonb`)
  - `pg` returns `bigint` as string → set a type parser to `Number`
- Upserts: `insert().onConflict('id').merge()` (both DBs); search: escaped `LIKE` (`ILIKE` on Postgres)

## Existing databases
- Two Knex migrations: `001-core` (shows, teams, games, matches, media) and `002-library` (questions, tasks + moving game content into them)
- Each one skips the tables that already exist, so an old database just gets them recorded
- On start, an old SQLite DB with `schema_migrations` gets the missing old steps (v2–v4) applied first, then that table is dropped → no data loss

## Tests
- Repository, service and migration tests run on SQLite (`:memory:`) and Postgres (**PGlite**, in-process, no Docker)
- knex-pglite 0.14 reports `.delete()` as `DEL` (no row count): small fix in `testing.ts`; real `pg` is fine

## Steps
- [x] Knex + `pg`; `node:sqlite` client (A) with its own tests
- [x] Migrations to Knex, adopt existing DBs
- [x] Repositories on Knex (questions, tasks, shows, media, matches)
- [x] Config switch (`DATABASE_URL`); `pg` bigint parser
- [x] Test matrix SQLite + PGlite
- [x] `pnpm app`: still one file (unused Knex drivers are esbuild externals), old dev DB adopted

## Notes
- Import as `import knex from 'knex'`: Knex is CommonJS, and Node's ESM loader doesn't see its named `knex` export
- Not yet run against a real Postgres server (comes with XX)

## Sources
- Knex better-sqlite3 client (driver options, `nativeBinding`): https://knexjs.org/guide/
- Custom Knex client by subclassing the SQLite client: https://www.pkgstats.com/pkg:@photostructure/knex-sqlite
- Knex added better-sqlite3 (sqlite3 unmaintained): https://github.com/knex/knex/pull/4871
- SEA: native addons can't load from the embedded files: https://nodejs.org/api/single-executable-applications.md
- Kysely migrations: https://kysely.dev/docs/migrations · `node:sqlite` dialect: https://github.com/fileshed/kysely-node-sqlite
