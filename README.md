# Quizzem

A quiz show for a game night in the living room: the host runs it from a laptop, a TV shows the questions, and players join on their phones over the home Wi-Fi. No internet and no accounts needed.

## For the game night

1. Run `pnpm app` once: it builds a single file, `build/quizzem` (`quizzem.exe` on Windows).
2. Start that file on the host laptop. It opens the host page and prints the addresses and the host PIN.
3. Open the screen address on the TV (or on a second window on the laptop, sent to the TV).
4. Players scan the QR code on the screen and join on their phones (same Wi-Fi as the laptop).

The data (shows, questions, pictures, the running match and `quizzem.log`) lives in the user profile: `%APPDATA%\Quizzem` on Windows, `~/Library/Application Support/Quizzem` on macOS, `~/.local/share/quizzem` on Linux. The host PIN is in `config.json` there.

## Development

Needs Node 24 and pnpm (version in `package.json`).

```sh
pnpm install
pnpm dev
```

| What | Address |
| --- | --- |
| Host | http://localhost:5173/host |
| Screen | http://localhost:5173/screen |
| Players | http://&lt;LAN IP&gt;:5173/play (the screen shows the QR code) |
| Backend | http://localhost:3000 (Vite forwards `/api`, `/media` and `/ws` to it) |

- The dev PIN is `HOST_PIN` in `packages/backend/.env.development`.
- Dev data lives in `packages/backend/.data`; `pnpm db:reset` deletes it (stop `pnpm dev` first).
- After changing `packages/shared`, it is rebuilt by `pnpm dev`; for a one-off: `pnpm --filter @quizzem/shared build`.

### Checks

```sh
pnpm check         # all of the below
pnpm typecheck
pnpm lint
pnpm format        # or format:check
pnpm test          # backend (SQLite and Postgres via in-process PGlite) and frontend unit tests
pnpm test:e2e      # builds the backend, starts it, and plays a short show over WebSocket
```

CI (`.github/workflows/ci.yml`) runs the same on pushes to main and on pull requests.

### Packages

- `packages/shared`: types and Zod schemas used by both sides (shows, questions, the WebSocket protocol).
- `packages/backend`: NestJS. REST for the editor (`/api`), one WebSocket (`/ws`) for the live show, Knex on SQLite (or Postgres with `DATABASE_URL`).
- `packages/frontend`: React, Vite and Tailwind. Host, screen and phone pages plus the editor.
- `scripts/build-app.mjs`: the one-file app (Node single executable, no native modules).
- `planning/`: how each part was planned and built (`00-plan.md` is the index).

### Settings

| Variable | Effect |
| --- | --- |
| `HOST_PIN` | Fixed host PIN instead of the one in `config.json`. |
| `QUIZZEM_DATA_DIR` | Data folder. |
| `QUIZZEM_DB` | SQLite file (default `<data>/quizzem.db`). |
| `DATABASE_URL` | `postgres://…`: use Postgres instead of SQLite. |
| `BACKEND_PORT` | Port (default 3000; the app takes the next free one). |
| `LAN_IP` | The address phones use, if the wrong network adapter is picked. |
| `QUIZZEM_OPEN` | `0`/`1`: open the browser on start (the app does by default). |
| `QUIZZEM_HOSTS` | Extra host names to accept (comma-separated), if you open Quizzem by a public-looking domain name. |
