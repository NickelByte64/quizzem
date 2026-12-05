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

## Steps
- [ ] Shared: `reveal` on buzzer questions, `startedAt`/paused time in the view
- [ ] Backend: reveal clock, pause on buzz, points by time
- [ ] Screen effects (zoom, blur, pixelate), reverse audio, snippets
- [ ] Editor + preview
- [ ] Tests: pause/resume, points by time
