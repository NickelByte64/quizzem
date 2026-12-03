# 00 – Plan

Game-night manager à la _Schlag den Raab_: N players/teams, game _n_ = _n_ points.

## Architecture

- **Server owns state**: one in-memory `ShowState`; clients send commands, server validates, broadcasts full state.
- **Per-role views of state**: e.g. answers hidden from players until revealed.
- **`packages/shared`**: state, command and message types for backend + frontend.
- **Views (one SPA)**:
  - `/host` – controls + hidden info (PIN from `.env`)
  - `/screen` – TV: scoreboard, game, buzzer result, join QR
  - `/play` – join (name, team) + game controller
- **Identity**: `playerId` in `localStorage` → reconnect as same player.
- **Network**: Vite `--host`, proxies `/ws` to backend → one LAN URL.
- **Transport**: raw `ws` (Nest `WsAdapter`), own reconnect + heartbeat.
- **Storage**: SQLite (`node:sqlite`) in a per-user data dir; web-app ready (see 02).
- **Target**: one-click desktop download; maybe a hosted web app later.

## Steps

- [ ] **01 PoC** – buzzer game, 2 teams, live scores → [01-poc.md](01-poc.md)
  - [x] `packages/shared` types
  - [x] Backend: `ShowGateway` + `ShowService`
  - [x] First buzz locks; games from JSON
  - [x] Frontend: `useShow()` hook, path switch, basic UI
  - [x] Fair buzzing: clock sync + earliest press wins (pulled in from 04)
  - [ ] Test with real phones on LAN
- [ ] **02 Persistence** – SQLite, state survives restarts, matches → [02-persistence.md](02-persistence.md)
- [ ] **03 Game engine** – game types as modules (config, state, commands, scoring, 3 views): buzzer quiz, multiple choice, estimate, free text (host judges), physical game; SdR scoring + early end
- [ ] **04 Content** – show editor, media uploads, export/import `.zip`
- [ ] **05 Polish** – animations, sounds, robust reconnect, presenter remote
- [ ] **06 Ship** – backend serves frontend, one-file app per OS; optional web app (rooms, accounts, Postgres)
