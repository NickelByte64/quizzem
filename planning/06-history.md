# 06 – Results history

See past matches and who won. Small step; can come any time after 02.

## Decisions
- Data is already there: ended matches keep their final `state_json`
- Add summary columns on end for cheap lists: `winner_team_id`, `scores_json` – migration
- Player identity across matches = name only for now (no accounts); accounts → 09

## Steps
- [ ] `MatchRepository.listEnded(showId?)` + `get(id)`
- [ ] "End match" on host (without starting a new one); summary filled on end
- [ ] `/host/history`: list (date, show, teams + scores, winner), detail (per-game winners, players)
- [ ] Screen: end-of-match ceremony (final scores, winner) – reused from 07 polish
- [ ] Delete a match from history

## Later
- Stats: wins per team/player name, most-won game types
