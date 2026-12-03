# 03 – Game engine

Each game type is a module; a show is a list of games of different types.
The buzzer from 01 becomes one building block of them.

## Concepts
- **Game type** = one module per type, backend + frontend:
  - `validateConfig(config)` – what the editor (04) may save
  - `initialState(config)` – state when the game starts
  - `commands` – e.g. `answer`, `reveal`, `judge`; each says which role may send it
  - `viewFor(role, playerId)` – hides answers until revealed (host sees all)
  - `result` – which team won the game (host can always override)
  - Frontend: `HostPanel`, `ScreenView`, `PlayerView`, later `ConfigForm` (04)
- **Rounds**: most games are a series of rounds (questions); win rule per game: `firstTo: N` or `mostAfterAll`
- **Building blocks** shared by types: buzzer (01, with lockout after a wrong answer), timer, answer collection, reveal
- **Timer**: server sets a deadline; phones count down using the clock sync from 01; late answers rejected
- Pure logic (state + command → new state), timers via an injected clock → easy unit tests

## Protocol
- One message for all types: `game:command { gameId, command, data }`, typed per type in `packages/shared`
- `ShowState.games[i]` gets `type`, `config` (host view only where secret) and `state`
- `stateVersion` in `state_json`: old saved matches still load after changes

## Game types (first set)
| Type | How it plays | Round winner |
| --- | --- | --- |
| Buzzer quiz | Host reads/shows question, buzz, host judges; wrong → buzzer reopens without that player | Correct answer |
| Multiple choice | Everyone answers on the phone within a time limit, then reveal | Most correct / fastest correct team |
| Estimate | Everyone types a number | Closest |
| Free text | Everyone types; host sees all answers, marks right/wrong | Host judges |
| Physical | Played off-device; optional stopwatch/countdown on screen | Host picks |

## Schlag-den-Raab scoring
- Game n = n points (exists); winner of the game takes them
- **Early end**: match is decided when no other team can catch up (`score + remaining points < leader`)
- **Tie at the end**: tiebreak game (host picks which)
- Screen shows "can still be won by …" / "match decided"

## Steps
- [x] Engine core: type registry, `game:command`, per-role views, timer block
- [x] Move 01's buzzer into **buzzer quiz** (with questions, judge, lockout)
- [x] Multiple choice, estimate, free text, physical
- [x] Frontend registry: views per type for host/screen/player
- [x] SdR scoring: early end, tiebreak
- [x] Update `data/show.json` with one game of each type
- [x] Tests per type + scoring

## Code
- Backend `src/games/`: `engine.ts` (module interface, rounds, win rules, press time), `buzzer.game.ts`, `answers.game.ts` (choice/estimate/text share one engine), `physical.game.ts`, `registry.ts`, `match-state.ts`
- `ShowService` keeps the full `MatchState` (saved) and projects `ShowState` per role (`viewFor`)
- Frontend `src/games/`: `common.tsx` (round info, countdown, answers, host round buttons), one file per type, `registry.ts`, `CurrentGame.tsx`
- Open matches from step 02 (state v1) are ended on start and a new match begins

## Decided while building
- Team answers: every player answers, the team's **best** answer counts (earliest correct / closest)
- Buzzer quiz without questions = host asks out loud, unlimited rounds, first to 3
- Host awards the game; the button of the team that met the win rule pulses (no auto-award)
- Wrong buzz locks out the whole team for that round

## Open
- Bets/jokers like on TV? Later
