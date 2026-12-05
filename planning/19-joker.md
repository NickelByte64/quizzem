# 19 – Joker per team

Goal: a nod to the show. Once per match, each team can play a joker on a game.

On *Schlag den Star* (seasons 2–5), the candidate had to use Raab as a stand-in in one of the first six games, before match point; if he won, the points went to the candidate.

## Model
- Show setting `joker`: `'off'` (default) | `'double'` | `'standIn'`, plus `jokerUntilGame` (default 6, or half the show)
  - **double**: if the team wins that game, it gets twice the points; if it loses, nothing extra
  - **standIn**: someone else (a guest or a player from another team) plays the game for the team; the points go to the team. The app only shows it; the host makes it happen
- A team plays its joker **before the game starts**: from the host (or a team's phone, which the host confirms). Not allowed after `jokerUntilGame`, or once any team has match point (13)
- Match state: `jokers: Record<teamId, { gameId, kind }>`; game summary shows who used one
- Scoring: `awardGame` doubles the points for a double-joker team that wins

## Scoring and "decided" (careful)
- `matchStatus` must count unused double jokers: a team that still has one can gain up to its largest remaining game's points on top of `remaining`. Otherwise "decided" (03, 13) can be wrong
- Tiebreak games don't allow jokers

## UI
- Host: a "Joker" button per team on the game intro, until the cutoff
- Screen: a joker animation and "<team> plays its joker: double points!" / "… gets a stand-in"; a joker icon next to the team on the scoreboard while unused
- Phones: "Play joker" for the team (the host confirms)
- History: which game each team used its joker on

## Decided (recommended defaults, confirm before building)
- Off by default; one kind per show (not both)
- Phones may request the joker, the host confirms

## Steps
- [ ] Shared: show setting, `jokers` in match state + view, `STATE_VERSION` bump with migration of saved matches
- [ ] Backend: play joker (rules, cutoff), double scoring, `matchStatus` with unused jokers
- [ ] Host/screen/phone UI, history
- [ ] Tests: double win/loss, cutoff, decided with an unused joker
