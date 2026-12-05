# 13 – Match point and early finish

Goal: the "Matchball" moment from the show. Everyone can see when the next game can decide the match, and the host can finish as soon as it is decided.

## Already there (03)
- `matchStatus()` sets `decided` once nobody can catch up with the leader (`score + remaining < leader`)
- The screen shows a banner ("… can no longer be caught – match decided!") and the host has "End match"
- A tie at the end offers a tiebreak game

## New
- **Match point**: before or during a game, a team has match point if winning that game would decide the match
  - `MatchStatus.matchPointTeamIds: string[]`: for each team, check `matchStatus` as if it had won the current game. Several teams can have match point at the same time
  - **Screen**: a "MATCHBALL <team>" badge on the game intro and the scoreboard; a sound when it first appears
  - **Phones**: a small badge; host: a line above the game
- **Early finish**: once `decided`, the host banner gets an **"End match now"** button (same as "End match", with no extra confirm because it is clearly offered). "Keep playing" hides the offer for this match
- **Remaining games**: once decided, the game list on host and screen shows the unplayed games greyed out
- History: record whether a match ended early (`endedEarly`, shown as "decided after game 11 of 15")

## Interaction with other plans
- Joker (19): an unused "double points" joker raises what a team can still gain, so `decided` and match point must count it (see 19)

## Steps
- [ ] `matchPointTeamIds` in `matchStatus` (tests: 2 teams, 3 teams, several match points, tiebreak game)
- [ ] Screen/host/phone badges + sound
- [ ] "End match now" / "Keep playing" in the host banner
- [ ] Greyed-out remaining games, `endedEarly` in history
