# 17 – Matching game ("Zuordnen")

Goal: match items into pairs, e.g. heads of state to countries, actors to roles, flags to countries. On the show: "Zuordnen" (heads of state to 8 countries) and "Rollennamen".

## Model
- New question type **`match`**:
  - `prompt` ("Who leads which country?")
  - `pairs`: 3–8 entries `{ left: { text, media? }, right: { text, media? } }`
- New game type **`match`** in the answers engine:
  - phones get the left side in order and the right side shuffled (seeded, the same for everyone)
  - an answer is `number[]`: for each left item, the index of the chosen right item (see 14)
  - score = correct pairs; team best counts; earlier wins on equal scores. With round points (12), each team gets its correct pairs as points

## UI
- Phone: **tap a left item, then a right item** to pair them (more reliable than dragging); paired items get the same color; tap again to undo; "Lock in"
- Screen: both columns while answering; at reveal, lines draw between the correct pairs and each team's score appears
- Host: every team's pairs live
- Editor: a two-column list with "+ Pair"; pictures allowed on both sides (flags, faces)

## Steps
- [ ] Shared: `match` question schema, game type, view (right side shuffled for players)
- [ ] Backend: `match` kind, scoring
- [ ] Phone tap-to-pair UI, screen reveal, editor
- [ ] Tests: scoring, duplicates (one right item used twice), team best
