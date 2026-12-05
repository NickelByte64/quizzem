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
- New win rules next to `firstTo` and `mostAfterAll`:
  - `{ kind: 'firstToPoints', points: n }`
  - `{ kind: 'mostPoints' }` (after all rounds)
- `gameLeader()` counts points instead of round wins for these rules. The board's "can nobody catch up" check moves to `engine.ts` so every points game can use it
- Views: `RoundsView.roundPoints` (totals per team); `RoundInfo` shows them instead of round wins when the rule is points-based

## UI
- Host: the countdown next to the judge buttons; "Time's up" sounds on the screen
- Screen: a big countdown under the name of whoever buzzed; on steal, "Point to <team>!"
- Phone: the buzzing player sees the countdown
- Editor: "Answer time (seconds)" and "Wrong answer: lock out the team / point to the other team(s)"

## Decided (recommended defaults, confirm before building)
- Steal applies to a timeout as well as a wrong answer
- 3+ teams: all other teams get 1 point each (not just the next fastest)
- No answer timer by default; turning on steal sets 5 seconds

## Steps
- [ ] Round points + points win rules in the engine (tests for old saved matches)
- [ ] `answerSec` timer (`ctx.schedule`), timeout = wrong
- [ ] `wrong: 'steal'` in the buzzer game and the board
- [ ] Views, editor fields, sounds
- [ ] Tests: steal with 2 and 3 teams, timeout, host override
