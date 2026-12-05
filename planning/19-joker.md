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

## As built
- Show setting `joker: { kind: 'off' | 'double' | 'standIn', untilGame }` (default off, game 6). It is stored in the new `shows.settings_json` column (migration `004-show-settings`) and is part of the show input, export and import
- Match state version 4: `joker` (the rule, copied when the match starts), `jokers` (teamId → gameId) and `jokerRequests`. `migrateState` turns saved version 3 matches into version 4 (only new optional fields), so a running match continues after the update
- Rules: once per team, only before the current game starts (no round played, no winner), only up to `untilGame`, never in a tiebreak, and not once the match is decided or any team has match point. The host can take a joker back before the game starts
- Double: `winGame` gives `gamePoints()` (×2 for the team with its joker on that game); changing the winner moves the right amount. Stand-in: shown only, normal points
- `matchStatus` counts unused double jokers: a team can still gain the game its joker is on, or the biggest game it could still put it on. That applies both to "decided" and to match point (a team that would win twice is counted)
- Protocol: `host:joker { teamId, action: 'play' | 'cancel' | 'dismiss' }` and `joker:request` from phones. Requests are cleared when the game changes
- Host: a joker row per team under the game's winner buttons (play / take back / confirm or turn down a request); the winner button shows the doubled points
- Screen and phones: "🃏 <team> plays its joker: double points!" (or "a stand-in plays for them") under the game title; a 🃏 on the screen scoreboard for teams that still have theirs
- Phones: "Play joker on this game" (after a confirm), then "requested", "still available" or "used"
- History: 🃏 + team next to the game, and the match's joker kind in `MatchDetail`
- Not built: a separate joker animation on the screen beyond the banner's zoom-in

## Steps
- [x] Shared: show setting, `jokers` in match state + view, `STATE_VERSION` bump with migration of saved matches
- [x] Backend: play joker (rules, cutoff), double scoring, `matchStatus` with unused jokers
- [x] Host/screen/phone UI, history
- [x] Tests: double win/loss, cutoff, decided with an unused joker
