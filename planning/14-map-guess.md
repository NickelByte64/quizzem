# 14 – Map guess ("Wo liegt was?")

Goal: everyone taps where a place is on a map; the closest tap wins the round. A classic on the show, and a phone is the right input for it.

## Model
- New question type **`map`** (bank, categories, levels like the others):
  - `prompt` ("Where is Timbuktu?")
  - `map`: a `MediaRef` image (any picture: world map, country, city plan, the living room floor plan)
  - `answer: { x, y }` in 0–1 relative to the image, so it works at any screen size
  - optional `label` shown at reveal ("Timbuktu, Mali")
- New game type **`map`** in the answers engine (like estimate):
  - every player taps once (can change until time runs out); the team's best tap counts
  - `diff` = distance in % of the image width; closest wins, earlier wins on equal distance
- `AnswerView.value` widens to `string | number | number[]`; a tap is `[x, y]`. Matching (17) and order (15) reuse this

## Map images
- Start with an uploaded image per question (works offline, any map)
- Ship one default world map in the app (public domain, e.g. Natural Earth), so a question works without an upload. The editor picks it by default
- Later, maybe: real coordinates (lat/lng) and distance in km on the built-in world map. Not in this plan

## UI
- Editor: the map image; click to place the answer pin; the pin can be dragged
- Phone: the map fills the screen, pinch to zoom; tap places your pin; "Lock in"
- Screen: the map while answering (no pins); at reveal, all team pins drop in, then the answer pin, with lines and the winner highlighted
- Host: sees every pin live and the answer

## As built
- Question type `map`: `prompt`, `media` (the map image, required), `answer: { x, y }` (0–1), optional `label`, `aspect` (width / height, set by the editor when the image loads)
- Game type `map` in the answers engine (`closest: true`, like estimate). Distance = `hypot(dx, dy / aspect)` in % of the map width, so both directions count the same
- `AnswerValue` = `string | number | number[]`; a tap is `[x, y]` (15 and 17 reuse it)
- One answer per player as in the other answer games: tap to place/move the pin, then "Lock in"
- `MapImage` (`features/games/map-image.tsx`): image + pins + dashed lines to the right spot; used by the editor, host, screen (bigger pins) and phones. Phones get a "Zoom in" toggle (the map in a scroll box at 250 %) instead of pinch zoom
- **Not done:** the bundled default world map. Downloading a map file needs your OK; until then each map question needs an uploaded image
- Fix on the way: media did not load in dev, because express's `sendFile` refuses paths with a dot-folder (`.data`). `dotfiles: 'allow'` on the media route

## Steps
- [x] Shared: `map` question schema, `GAME_QUESTION_TYPE`, wider answer value
- [x] Backend: `map` kind in `answers.game.ts` (no migration: questions store `type` + `data_json`)
- [x] Editor with pin placement
- [ ] Bundle a default world map (needs a public-domain map file downloaded with your OK)
- [x] Phone tap/zoom, screen reveal animation, host view
- [x] Tests: distance, ties, team best answer, late taps
