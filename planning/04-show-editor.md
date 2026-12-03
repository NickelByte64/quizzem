# 04 – Show library & editor

Hosts create and edit shows in the app and pick one when starting a match.
Needs 03 (game types define what a game's config looks like).

## Decisions
- **REST for editing** (`/api/shows`), WebSocket stays for the live game: editing isn't realtime, REST is simpler to validate and test
- Host auth: PIN as a header for now (accounts → 09)
- Validation with `class-validator` (already installed)
- A running match keeps its own copy of the show (`state_json`): edits apply to the **next** match
- Show JSON gets a `version` field (also the export format in 05)

## Library
- [ ] `/host/shows`: list, create, duplicate, delete (not if an open match uses it)
- [ ] `ShowRepository`: `update`, `delete`, `duplicate`

## Editor
- [ ] Title, teams (name, color, add/remove/reorder)
- [ ] Games: add, remove, reorder (drag), title, description, type
- [ ] Per-type config form (from 03's game modules), e.g. questions + answers
- [ ] Points preview (game n = n points) and max total
- [ ] Autosave with "saved" indicator

## Pick show for a new match
- [ ] "New match" opens a dialog with the show list → `host:newMatch { showId }`
- [ ] Players stay if their team id exists in the new show; others go back to the team picker (name kept)

## Open
- Shared vs. per-type question bank? (start: questions live inside their game)
