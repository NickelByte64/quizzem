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
- [ ] Engine core: type registry, `game:command`, per-role views, timer block
- [ ] Move 01's buzzer into **buzzer quiz** (with questions, judge, lockout)
- [ ] Multiple choice, estimate, free text, physical
- [ ] Frontend registry: views per type for host/screen/player
- [ ] SdR scoring: early end, tiebreak
- [ ] Update `data/show.json` with one game of each type
- [ ] Tests per type + scoring

## Open
- Team answers: every player answers (best counts) or one answer per team (first/captain)? Start: every player, best counts
- Bets/jokers like on TV? Later
