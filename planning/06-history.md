# 06 – Results history

See past matches and who won. Small step; can come any time after 02.

## Decisions
- Data is already there: ended matches keep their final `state_json`
- Summary columns on end for cheap lists: `winner_team_id`, `summary_json` (title, teams + scores) – migration 4
- Player identity across matches = name only for now (no accounts); accounts → 09

## Steps
- [x] `MatchRepository.listEnded()` + `getEnded(id)` + `delete(id)`
- [x] "End match" on host (without starting a new one); summary filled on end
- [x] `/host/history`: list (date, show, teams + scores, winner), detail (per-game winners, players)
- [x] Screen, phones and host: final scores with the winner (animations → 07)
- [x] Delete a match from history (only ended ones)

## Code
- Backend `src/history/history.controller.ts` (`/api/matches`), `summarize()` in `games/match-state.ts`
- `MatchState.ended`: the service rejects every change after the end
- Frontend `views/HistoryView.tsx`, `FinalScores` in `components/show-parts.tsx`

## Decided while building
- Matches ended before step 06 have no summary: it is computed from their state when listed
- After a restart with no open match, the next match uses the show of the last match

## Later
- Stats: wins per team/player name, most-won game types
