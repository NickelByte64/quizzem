# 12 – Steal rule for the buzzer quiz ("Blamieren oder Kassieren")

Goal: the show's signature quiz. Buzz, then answer within a few seconds. A right answer scores; a wrong answer or no answer gives the point to the other side.

Source: on the TV show the answer time is 5 seconds, a right answer scores, and a wrong one goes to the opponent ([Joyn](https://www.joyn.de/play/clip/blamieren-oder-kassieren-xphph8k4mjuh)). One show had 13 questions.

## Model
- `BuzzerConfig` gets two options:
  - `answerSec`: 0 = off (today's behaviour); e.g. 5. The countdown starts once a buzz is decided
  - `wrong`: `'lockout'` (today) | `'steal'`
- **Steal** with 2 teams: a wrong answer, or running out of time, ends the round and the other team wins it. No lockout, no reopening
- **Steal** with 3+ teams: every other team gets the point for the round (see *Round points* below)
- **Timeout**: the server marks the answer wrong when time runs out. The host can still override with the round winner buttons
- `BoardConfig` (11) gets the same two options, because the board plays buzzer rounds

## Round points (foundation, reused by 15 and 16)
Today a round has exactly one winner (`results: (teamId | null)[]`). Steal with 3+ teams, "earlier buzz is worth more" (16) and "how many in the right place" (15) need **points per team per round**.
- `RoundsPlay.points?: Record<teamId, number>[]`: one entry per finished round. Missing = 1 point for the round winner (old saved matches keep working)
- Win rules count points: `firstTo n` = first to n points, `mostAfterAll` = most points (a won round is 1 point, so nothing changes for existing games)
- Views: `RoundsView.points` (totals per team); `RoundInfo` shows them next to the round chips when they differ from the round wins

## UI
- Host: the countdown next to the judge buttons; "Time's up" sounds on the screen
- Screen: a big countdown under the name of whoever buzzed; on steal, "Point to <team>!"
- Phone: the buzzing player sees the countdown
- Editor: "Answer time (seconds)" and "Wrong answer: lock out the team / point to the other team(s)"

## Decided (recommended defaults, confirm before building)
- Steal applies to a timeout as well as a wrong answer
- 3+ teams: all other teams get 1 point each (not just the next fastest)
- No answer timer by default; turning on steal sets 5 seconds

## As built
- No new win rule kinds: `gameLeader()` sums `RoundsPlay.points` (missing = 1 for the winner), so `firstTo`/`mostAfterAll` simply count points
- `buzzerRules()` in `buzzer.game.ts` reads `answerSec` + `wrong` for the buzzer quiz and the board; turning on steal defaults to 5 seconds
- The timer allows `ANSWER_GRACE_MS` (300 ms) after the deadline before it counts as wrong; judging, closing or reopening cancels it
- Steal with 2 teams: the other team wins the round (a normal result). With 3+: `results` = null, `points` = 1 per other team (the board multiplies by the cell's points)
- The host's "Round winner" buttons still override (they clear the round's own points)
- The board's "can nobody catch up" check stayed in `board.game.ts` (nothing else needs it yet)
- Screen: countdown next to the buzzing player, "Point to …!" after a steal; countdown ticks and "time's up" sounds; buzz sounds on the board too

## Steps
- [x] Round points + points win rules in the engine (tests for old saved matches)
- [x] `answerSec` timer (`ctx.schedule`), timeout = wrong
- [x] `wrong: 'steal'` in the buzzer game and the board
- [x] Views, editor fields, sounds
- [x] Tests: steal with 2 and 3 teams, timeout, host override
