# 04 – Show library & editor

Hosts create and edit shows in the app and pick one when starting a match.
Needs 03 (game types define what a game's config looks like).

## Decisions
- **REST for editing** (`/api/shows`), WebSocket stays for the live game: editing isn't realtime, REST is simpler to validate and test
- Host auth: PIN in the `x-host-pin` header for now (accounts → 09)
- A running match keeps its own copy of the show (`state_json`): edits apply to the **next** match
- Show JSON gets a `version` field in the export format (05)

## Library
- [x] `/host/shows`: list, create, duplicate, delete (not if the running match uses it)
- [x] `ShowRepository`: `update`, `delete` (duplicate = get + create)

## Editor
- [x] Title, teams (name, color, add/remove/reorder)
- [x] Games: add, remove, reorder, title, description, type
- [x] Per-type config form, e.g. questions + answers, win rule
- [x] Points preview (game n = n points) and max total
- [x] Autosave with "saved" indicator; server errors shown ("Game 2: Question 1: …")

## Pick show for a new match
- [x] "New match…" opens a show picker → `host:newMatch { showId }`
- [x] Players stay if their team id exists in the new show; others go back to the join form (name prefilled)

## Code
- Backend `src/library/`: `shows.controller.ts`, `show-input.ts` (`normalizeShow`, `blankShow`), `host-pin.guard.ts`, `show-error.filter.ts` (ShowError → 400)
- Shared `shows.ts`: `ShowDoc`, `ShowInput`, `GameDef`, `ShowListItem`
- Frontend `src/editor/` (editor, per-type forms, fields), `views/ShowsView.tsx`, `lib/api.ts`

## Decided while building
- Validation with the game modules' own `normalizeConfig` instead of `class-validator`: one rule set for editor, show file and import (05)
- Deleting a show only hides it (`deleted_at`, migration 2): ended matches still point to it (history, 06)
- Reorder with ↑/↓ buttons instead of drag & drop (works on phones, no library)
- Strict validation on autosave: an incomplete question shows "Not saved: …" until it's filled in

## Open
- Shared vs. per-type question bank? (start: questions live inside their game)
