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

## Steps
- [ ] Shared: `memorize` in the question base, `memorizing` phase
- [ ] Backend: phase handling in the buzzer and answers engines (`start` goes to `memorizing` when set)
- [ ] Screen/phone/host views; editor toggle
- [ ] Tests: auto-advance, skip, content hidden from players outside the stage
