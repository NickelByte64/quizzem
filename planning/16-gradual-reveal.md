# 16 – Picture and audio recognition with a gradual reveal

Goal: a picture zooms out or gets sharper, or a song plays backwards or in longer snippets, and buzzing earlier is worth more. Buzzer questions already carry media (05); this adds the reveal.

On the show: "Musik rückwärts" (name a song played backwards), "Tiere", "Autos" and "Länderumrisse" (recognise from a picture).

## Model
- Buzzer question gets an optional `reveal`:
  - picture: `{ kind: 'zoom' | 'blur' | 'pixelate', seconds }`: from fully hidden to fully visible over `seconds`
  - audio: `{ kind: 'reverse' }` (the whole clip backwards) or `{ kind: 'snippets', steps: [1, 3, 8] }` (the host plays longer parts)
- The reveal runs on a server clock: `startedAt` in the view, so screen, host and phones agree (clock sync from 01). It pauses while someone is answering and resumes after a wrong answer
- **Worth more early** (needs round points from 12): points = `max(1, ceil(maxPoints × time left / seconds))`, e.g. 3 / 2 / 1. Off = normal round win
- Reverse audio: the screen decodes the clip with the Web Audio API and plays the buffer reversed; no server work, no extra file

## UI
- Screen: the effect (CSS `transform: scale` for zoom, `filter: blur` for blur, a canvas for pixelate); shows the points it is worth right now
- Host: sees the full picture and the answer; can pause the reveal or jump to the end
- Phone: buzzer as now, plus "worth 3 points" while it counts down
- Editor: a "Reveal" select under the media field; a preview button

## Decided (recommended defaults, confirm before building)
- Only buzzer questions (and so the board) get reveals; choice/estimate can come later
- No video reveals (reversing video in the browser is unreliable)

## As built
- Buzzer question `reveal: { kind, seconds, steps }` (`REVEAL_KINDS`); the schema checks it fits the media (picture reveals need an image, `reverse`/`snippets` an audio file)
- `play.gradual` copies the reveal when the round starts. Pictures run on the server clock (`startedAt` + `elapsedMs`), pause when a buzz is decided and resume when the buzzer reopens; "Show whole picture" (`revealAll`), a correct answer and "Reveal" finish it
- Snippets: the host's `nextSnippet` plays the next length; `Playback.stopAt` makes the screen stop the audio there
- Early points: `BuzzerConfig.earlyPoints` (0 = off). A correct answer to a revealed question is worth `max(1, ceil(max × part hidden))`, with snippets `max − (snippets − 1)`. Reversed audio has no progress, so it counts 1. Uses the round points from 12
- The board plays picture/audio reveals too (the picked cell's question), always with the cell's points
- Screen: zoom (CSS scale 8× → 1×), blur (40 px → 0), pixelate (canvas, blocky for a while); reversed audio decoded and reversed with the Web Audio API, following play/pause/restart; "Worth n points" on screen, host and phones
- Phones show "Watch the screen" instead of the picture while a reveal runs
- Fix on the way: the React Compiler memoized `serverNow()` in render, so timer-only re-renders showed a stale time (a frozen zoom, and the physical game's stopwatch). `useServerNow()` keeps the time in state; `Countdown`, the reveal, "Worth" and the stopwatch use it

## Steps
- [x] Shared: `reveal` on buzzer questions, `startedAt`/paused time in the view
- [x] Backend: reveal clock, pause on buzz, points by time
- [x] Screen effects (zoom, blur, pixelate), reverse audio, snippets
- [x] Editor: reveal select (+ seconds / snippet lengths) per buzzer question, early points per game
- [ ] Preview button in the editor (not built; start a test match to see a reveal)
- [x] Tests: pause/resume, points by time
