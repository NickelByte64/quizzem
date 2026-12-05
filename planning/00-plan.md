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
  - [x] Fair buzzing: clock sync + earliest press wins (pulled in from polish)
  - [ ] Test with real phones on LAN
- [x] **02 Persistence** – SQLite, state survives restarts, matches → [02-persistence.md](02-persistence.md)
- [x] **03 Game engine** – game types as modules, SdR scoring + early end → [03-game-engine.md](03-game-engine.md)
- [x] **04 Show library & editor** – create/edit shows, pick show for a match → [04-show-editor.md](04-show-editor.md)
- [x] **05 Media & sharing** – uploads, media in games, export/import `.zip` → [05-media-sharing.md](05-media-sharing.md)
- [x] **06 History** – past matches and winners → [06-history.md](06-history.md)
- [x] **07 Polish** – animations, sounds, robust reconnect, presenter remote → [07-polish.md](07-polish.md)
- [x] **08 Ship** – backend serves frontend, one-file app per OS → [08-ship.md](08-ship.md)
- [x] **09 Architecture** – core + feature modules, Zod schemas, question bank, tasks → [09-architecture.md](09-architecture.md)
- [x] **10 Knex** – one schema + migrations for SQLite (app) and Postgres (web) → [10-knex.md](10-knex.md)
- [x] **11 Categories** – category + difficulty per question, category board with points by level → [11-categories.md](11-categories.md)
- [x] **12 Steal buzzer** – "Blamieren oder Kassieren": answer timer, wrong answer goes to the others; round points → [12-steal-buzzer.md](12-steal-buzzer.md)
- [x] **13 Matchball** – match point badge, "End match now" once decided → [13-matchball.md](13-matchball.md)
- [x] **14 Map guess** – "Wo liegt was?": tap the map, closest wins → [14-map-guess.md](14-map-guess.md)
- [x] **15 Order game** – put items in order on the phone → [15-order-game.md](15-order-game.md)
- [x] **16 Gradual reveal** – zoom/blur pictures, reversed audio, earlier buzz worth more → [16-gradual-reveal.md](16-gradual-reveal.md)
- [x] **17 Matching game** – "Zuordnen": pair items on the phone → [17-matching-game.md](17-matching-game.md)
- [x] **18 Memory round** – show, hide, then ask; a stage on any question → [18-memory-round.md](18-memory-round.md)
- [x] **19 Joker** – once per team: double points or a stand-in → [19-joker.md](19-joker.md)
- [ ] **20 Review** – stability, UX, security, performance before the first game night → [20-review.md](20-review.md)
  - [x] A1 Offline feedback on phones and host
  - [x] A2 Phone screens going dark
  - [x] A3 Timer errors must not stop the server
  - [x] A4 Host undo and confirmations
  - [x] A5 Host PIN brute force
  - [x] A6 Single app instance
  - [x] A7 Readable from the sofa
- [ ] **XX Web app** (later) – rooms, accounts, Postgres, S3 → [XX-web-app.md](XX-web-app.md)

Order: 03 → 04 → 05 (each needs the one before). 06 fits anywhere after 02.
12 adds round points, which 15, 16 and 17 use for partial scores. 14 widens the answer value, which 15 and 17 reuse. 19 changes "decided" from 13.
