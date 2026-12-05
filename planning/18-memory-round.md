# 18 – Memory round ("Sätze merken" / "Sachen merken")

Goal: show something for a few seconds, hide it, then ask about it. On the show: "Sätze merken", "Ablenken" (remember a sentence while being distracted) and "Sachen merken" (where the picture appeared on the players' desks, not the studio screens).

## Model
- Every question type gets an optional **`memorize`** stage: `{ text?, media?, seconds, where: 'screen' | 'phones' }`
  - `text` or `media` is what to remember ("The red car, number 17, has three passengers"); the question itself asks about it ("What number was the car?")
- New phase **`memorizing`** before `asking`: `ready → memorizing → asking → …`
  - the server shows the content for `seconds`, then hides it and moves to `asking` on its own (`ctx.schedule`)
  - the host can skip ahead or show it again
- Works for buzzer, choice, estimate, text and the new types (14, 15, 17), so no new game type is needed
- Distraction ("Ablenken") is left to the host: e.g. a physical task in between, or the host just talks

## UI
- Screen: a big countdown over the content, then "Remember?" before the question
- Phones: when `where: 'phones'`, each phone shows the content, with screenshots discouraged by a short display time (can't be prevented)
- Host: sees the content all the time
- Editor: a "Memorize first" toggle on any question, with text/media, seconds and where

## Decided (recommended defaults, confirm before building)
- A stage on questions, not its own game type (as proposed)
- Default 10 seconds, shown on the screen

## As built
- `memorize: { text?, media?, seconds (2–120, default 10), where: 'screen' | 'phones' }` on every question type. It needs a text or a picture, and only pictures are allowed (audio/video would need the screen's playback controls)
- New phase `memorizing`. `start` goes there when the question has a stage, and after `seconds` the round moves to `asking` by itself (`ctx.schedule`). The time limit and the buzzer start only then. Shared code is in `backend/src/features/games/memorize.ts`, used by the buzzer quiz, the board (the picked cell's question) and all answers games (choice, estimate, text, map, order, match)
- Host commands `skipMemorize` (hide and ask now) and `showMemorize` (show again: while memorizing, or while asking as long as nobody has buzzed or answered; it restarts the countdown and the time limit)
- Who sees what: the host sees the content all the time. Screen or phones (by `where`) see it only while memorizing, and everyone sees it after the reveal. Screen and phones don't get the question or the options while memorizing
- Screen/phones: "Remember this!" with the content and a countdown. The other side shows "Look at your phone" or "Watch the screen". After the reveal a small "To remember was …" box appears. All of this happens in `CurrentGame`, so no game view needed changes
- Host: a box above the game with the content, the countdown, "Hide and ask now" and "Show again"
- Editor: a "Memorize first" checkbox under every question, with text, picture, seconds and screen/phones

## Steps
- [x] Shared: `memorize` in the question base, `memorizing` phase
- [x] Backend: phase handling in the buzzer and answers engines (`start` goes to `memorizing` when set)
- [x] Screen/phone/host views; editor toggle
- [x] Tests: auto-advance, skip, content hidden from players outside the stage
