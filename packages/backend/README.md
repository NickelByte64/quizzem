# backend

NestJS server for Quizzem: the editor's REST API (`/api`), media (`/media/:id`) and the live show over one WebSocket (`/ws`). See the [root README](../../README.md) for setup, scripts and settings.

- `src/core`: app setup, host PIN, database (Knex, migrations), media storage.
- `src/features/games`: one module per game type (rules, views per role, timers).
- `src/features/matches`: the running match (`ShowService`), the WebSocket gateway, saving and history.
- `src/features/shows`, `questions`, `tasks`, `categories`, `media`, `archive`: the library behind the editor.

`pnpm test` runs the Vitest suite on SQLite and Postgres (PGlite).
