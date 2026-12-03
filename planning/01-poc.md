# 01 – PoC

Buzzer game, 2 teams, live scores, three views.

## Run
```
pnpm dev                 # backend :3000 + frontend :5173
```
- Host: `/host?pin=1234` (set `HOST_PIN`; PIN is saved and removed from the URL)
- Screen: `/screen` – QR code points to the LAN IP (`LAN_IP` overrides)
- Players: `/play`
- Env: `HOST_PIN`, `BACKEND_PORT` (3000), `SHOW_FILE` (`data/show.json`), `LAN_IP`

## Code
- `packages/shared` – types only: `ShowState`, `ClientMessage`, `ServerMessage`
- `backend/src/show/`
  - `show.service.ts` – state + rules, notifies on change
  - `show.gateway.ts` – `/ws`, sessions, role checks, broadcast, 10 s ping heartbeat
  - `show.config.ts` – loads `data/show.json` (teams, games; game n = n points)
- `frontend/src/`
  - `lib/show-client.ts` – `ShowClient` (reconnect with backoff, re-hello) + `useShow()`
  - `views/` – `HostView`, `ScreenView`, `PlayView`
  - `components/show-parts.tsx` – scoreboard, game header, badges

## Protocol
JSON `{ event, data }`. Client sends `hello { role, playerId?, pin? }` on every connect.
Server answers every change with `state { state, me }` (full state) or `error { message }`.

| Command | Role |
| --- | --- |
| `join`, `buzz` | player |
| `host:openBuzzer`, `host:resetBuzzer` | host |
| `host:winGame` (game points, moves on winner change) | host |
| `host:awardPoints` (± correction) | host |
| `host:setGame`, `host:removePlayer`, `host:resetShow` | host |

## Verified
- Service unit tests (`pnpm test`): points, buzz lock, winGame, validation
- Browser: host + screen + player tab + scripted 2nd player → buzz order, scores, reload keeps player, offline dot

## Open
- Test with real phones on LAN
- State is lost on backend restart (→ 03)
- Buzz fairness = server arrival order (→ 04 clock sync)
