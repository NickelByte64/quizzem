# 15 – Order game ("Wann war das?" / sorting)

Goal: put 4–6 items in the right order on the phone: events by year, countries by size, songs by release date.

## Model
- New question type **`order`**:
  - `prompt` ("Oldest first")
  - `items`: 3–6 entries `{ text, media?, value? }`, stored **in the right order**. `value` is an optional label shown at reveal ("1969")
- New game type **`order`** in the answers engine:
  - phones get the items shuffled (the same shuffle for everyone, seeded per round)
  - an answer is a permutation `number[]` (see the wider answer value in 14)
  - score = items in the right place; team best counts; earlier wins on equal scores
- Round winner: the team with the most correct places (default). With round points (12) on, every team gets its number of correct places as points

## UI
- Phone: a list with drag handles **and** up/down buttons (dragging on small phones is fiddly); "Lock in"
- Screen: the items while answering; at reveal they slide into the right order one by one with their `value`, and each team's score appears
- Host: every team's current order live
- Editor: a list you reorder, with "+ Item" and optional value per item

## Decided (recommended defaults, confirm before building)
- Scoring "right place" (not "right neighbours" or partial credit); simple to explain
- 3–6 items (the user said 4–6; 3 makes quick rounds possible)

## Steps
- [ ] Shared: `order` question schema, game type, view (`items` without the order for players)
- [ ] Backend: `order` kind, seeded shuffle, scoring
- [ ] Phone reorder UI, screen reveal, editor
- [ ] Tests: scoring, team best, shuffle stays the same across reconnects
