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
- **Transport**: socket.io (open: or keep raw `ws`).

## Steps

- [ ] **01 PoC** – buzzer game, 2 teams, live scores
  - `packages/shared` types
  - Backend: `ShowGateway` + `ShowService`; commands `join`, `buzz`, `host:openBuzzer`, `host:resetBuzzer`, `host:awardPoints`, `host:nextGame`
  - First buzz locks; games from JSON
  - Frontend: `useShow()` hook, path switch, basic UI
  - Test with phones on LAN
- [ ] **02 Game engine** – game types as modules (config, state, commands, scoring, 3 views): buzzer quiz, multiple choice, estimate, free text (host judges), physical game; SdR scoring + early end
- [ ] **03 Content & persistence** – show editor, Postgres/TypeORM, media uploads, state snapshots
- [ ] **04 Polish** – animations, sounds, buzzer clock sync, robust reconnect, presenter remote
- [ ] **05 Deploy** – docker compose, backend serves frontend
