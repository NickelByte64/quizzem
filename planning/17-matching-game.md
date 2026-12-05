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

## As built
- Question type `match`: `prompt` (required) and 3–8 `pairs` (`MAX_MATCH_PAIRS`); pairs with an empty side are dropped before the check
- Game type `match` in the answers engine: the right side is shuffled when the round starts (`play.shuffle`, never the identity, the same for everyone). An answer is `number[]`: per left item, the position of the chosen right item as shown. Score = correct pairs, fewer wrong pairs wins, earlier on a tie; `partial` gives every team its best answer's correct pairs as points (round points from 12)
- Phone: tap a left item, then a right item; paired items share a color; tap a paired item to undo; "Lock in" once everything is paired
- Screen: both columns while answering; at reveal the correct pairs slide in row by row, then the answers with their scores
- Host: the right pairs from the start, and each answer's score. It does not show every team's pairs drawn out
- Editor: a row per pair with text and a picture on each side, move/remove, "+ Pair"
- `ItemCard` moved out of the order game into `item-card.tsx` and is shared by both games

## Steps
- [x] Shared: `match` question schema, game type, view (right side shuffled for players)
- [x] Backend: `match` kind, scoring
- [x] Phone tap-to-pair UI, screen reveal, editor
- [x] Tests: scoring, duplicates (one right item used twice) are refused; team best comes from the shared answers engine
