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

## As built
- `matchStatus()` returns `matchPointTeamIds`: teams whose win of the current game leaves every other team unable to catch up. Empty once decided, when the game has a winner, or after the match ended. In a tiebreak, every team on top has match point
- "MATCHBALL <team>" badge in `GameHeader` (host, screen, phones); `sounds.matchPoint()` on the screen when a team gets match point
- Host "Match" section: "End match now" / "Keep playing" once decided and games are left
- No game list to grey out exists on host or screen, so that part went into the history instead: "Decided after game n of m", unplayed games greyed out. Computed from the saved games, so no `endedEarly` column was needed

## Steps
- [x] `matchPointTeamIds` in `matchStatus` (tests: 2 teams, 3 teams, several match points, tiebreak game)
- [x] Screen/host/phone badges + sound
- [x] "End match now" / "Keep playing" in the host banner
- [x] Greyed-out remaining games, `endedEarly` in history
