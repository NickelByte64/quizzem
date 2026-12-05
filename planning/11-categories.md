# 11 – Categories and points per question

Goal: every question has a **category** (Science, Nature, Music, …) and a **difficulty**. Harder questions are worth more points. A new game type, the **category board**, uses both.

## Model
- **Categories**: a library feature `categories` (same CRUD as questions and tasks), page `/host/categories`
  - Created on first start with fixed ids (`category-science`, …): Science, Nature, Music, History, Geography, Sports, Film & TV, Food & Drink, General knowledge
  - The host can rename them and add or delete their own; each has a name, color and emoji
  - Deleting hides a category; questions and boards that use it keep it
- **Question** gets two fields (own DB columns, so the bank can filter):
  - `categoryId` (optional; old questions have none)
  - `level` 1–3 (easy, medium, hard), 1 by default
- **Points come from the level, not from the question**: the board sets what a level is worth (default 1 / 2 / 3, or e.g. 100 / 200 / 300). That keeps a question reusable in other shows.

## Category board (game type `board`)
- Config: categories (columns), points per level, buzzer questions
- A cell = the board question with that column's category and level. The editor fills cells with "+ Question" or "+ From bank" (filtered by category + level)
- Play:
  1. The host clicks a cell on the grid; it plays as a buzzer round (buzzer, judge, lockout: the buzzer quiz's handlers)
  2. A correct answer gives the team the cell's points; the cell turns the team's color
  3. Clicking the next cell moves on (no "Next round" button)
- The game is won once no other team can catch up with the points left on the board

## Decided
- Scoring **A**: board points count inside the game; the winner gets the game's usual match points (game n = n)
- Wrong answer: lockout, no minus points
- The host picks the next cell
- 3 levels, fixed

## As built
- **Shared**: `categories.ts` (`categorySchema`, `LEVELS`, `DEFAULT_CATEGORIES`), `categoryId` + `level` in `questionBodySchemas`, `BoardConfig`, `BoardView`, `GAME_QUESTION_TYPE` (board plays buzzer questions)
- **Backend**:
  - migration `003-categories`: `categories` table with the defaults, `questions.category_id` + `level`
  - `features/categories/` (repository, service, controller, module)
  - `features/games/board.game.ts`
  - shows store a board's `categoryIds` and resolve them, so a match keeps a copy of the names
  - archive v3: a `categories` list; import matches them by name or creates them (v1/v2 still import)
- **Frontend**: category + level in the question form, bank filters and badges, `/host/categories`, board editor, `board.tsx` (host, screen, phone)
- No `STATE_VERSION` bump: old saved matches are still valid
- Fix on the way: a round decided with the "Round winner" buttons left the buzzer open (buzzer quiz too). Buzzing now only counts while the question is being asked

## Steps
- [x] Categories feature + migration + default categories
- [x] Questions: category + level (schema, repository, filters, form)
- [x] Board game: engine, config, views, editor (fill cells from the bank)
- [x] Archive v3, starter show gets one board game
- [x] Tests (SQLite + PGlite), build exe

## Later
- Show the category and level as a badge in the live views of the other question games
