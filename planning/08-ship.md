# 08 – Ship

Friends download one file, double-click, and the game night opens in the browser.

## Steps
- [x] Backend serves the built frontend (SPA fallback) in production; one port for everything
- [x] `GET /api/info` → LAN addresses at runtime (replaces the build-time `__LAN_IP__`)
- [x] Host PIN: random on first start, kept in `<dataDir>/config.json` (`HOST_PIN` still overrides)
- [x] Port 3000, else the next free one; prints host/screen/join URLs and opens the host page (PIN included)
- [x] One-file app: compiled backend bundled into one CJS file (esbuild); frontend + starter show embedded as SEA assets; injected into a copy of `node` (`postject`)
- [x] `pnpm app` builds `build/quizzem[.exe]` for the current OS (~100 MB, mostly Node)

## How to
- `pnpm app` → `build/quizzem.exe` (Windows) / `build/quizzem` (macOS, Linux)
- `pnpm start` → build, then run the backend serving the frontend (`--production`)
- `QUIZZEM_OPEN=0` stops the app from opening the browser; `BACKEND_PORT`, `QUIZZEM_DATA_DIR`, `HOST_PIN` work as in dev

## Decisions
- Node SEA instead of pkg/Electron: official, no native modules needed (`node:sqlite` is built in)
- Bundle the `tsc` output, not the TS sources: esbuild can't emit decorator metadata Nest's DI needs
- One build per OS on that OS (SEA reuses the running `node` binary)
- Production = packaged app, `--production` or `NODE_ENV=production`; dev is unchanged (Vite + `.env.development`)

## Open
- Code signing (Windows SmartScreen / macOS Gatekeeper warn about unsigned apps); Windows build prints "signature seems corrupted" because node.exe's signature no longer matches
- CI: build Windows/macOS/Linux files on release (matrix job running `pnpm app`)
- Only tried on Windows so far
