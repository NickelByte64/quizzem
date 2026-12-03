# 07 – Polish

Make a game night feel like a show and survive real phones. No new game logic.

## Steps
- [x] **Reconnect**: reconnect at once when a tab becomes visible or the network returns; a silent socket (no answer in 3 s) is replaced
- [x] **Wake lock**: screen and phones stay on while the page is open (re-acquired after tab switches)
- [x] **Sounds** on the screen, synthesized with Web Audio (no files): buzz, wrong, round won, game won, countdown ticks, time's up, fanfare; "Click to enable sound" until the browser allows it
- [x] **Animations**: score pops, round chips pop in, buzzer winner, confetti for the match winner (CSS only)
- [x] **Presenter remote**: host page works on a phone – sticky bar with game prev/next and scores, bigger buttons

## Decisions
- Sound only on the screen (one speaker in the room); phones vibrate
- No sound/animation libraries: Web Audio + `tw-animate-css` + one keyframe

## Code
- Frontend `lib/sounds.ts`, `lib/use-screen-sounds.ts` (sounds from state changes), `lib/wake-lock.ts`, `components/effects.tsx` (sound button, confetti)
- `ShowClient.onWake` (visibility/online → reconnect or re-hello)

## Open
- Not yet tried on real phones (see 01)
