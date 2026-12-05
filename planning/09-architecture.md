# 09 – Architecture: core + features

Goal: clear boundaries, same CRUD shape everywhere, questions and physical tasks as their own reusable things.

## Recommendation: modular monolith, feature-first
- **`core/`** – used by every feature, knows no feature: database, migrations, errors, validation, auth (PIN), media store, realtime transport
- **`features/<name>/`** – one vertical slice each: schema → repository → service → controller → module
- **Rules**
  - Features import `core` and other features' **exported services** only; never another feature's repository or tables
  - No import cycles (lint rule `import/no-cycle`)
  - Simple CRUD stays simple: no CQRS/events unless a feature needs it
- **One schema, three uses**: Zod schemas in `packages/shared` → TS types, backend validation (`ZodValidationPipe`), editor form validation. Replaces hand-written `normalizeShow` checks and `class-validator`

## Layout (as built)
```
packages/shared/src/       Zod schemas + types: core (ids, media, errorMessage), questions, tasks, shows
packages/backend/src/
  core/        db (sqlite, migrations), errors (AppError + filter), http (ZodPipe, readBody),
               auth (host PIN), media (MediaStore), app (runtime, LAN, frontend serving)
  features/    questions/ tasks/ shows/ media/ archive/ matches/ games/
               each: *.repository.ts (abstract + Sqlite) → *.service.ts → *.controller.ts → *.module.ts
packages/frontend/src/
  core/        api (api, useApi, ids, media), live (ws client, clock sync), ui (button, fields, HostPage, …)
  features/    questions/ tasks/ shows/ history/ media/ games/
  views/       host, screen, play (live pages)
```
Dependency direction: `matches → shows → questions, tasks` · `archive → shows, media`. Shows learns the running show via `setInUse()` (no cycle).

## Same API per library feature
| | REST | Notes |
|---|---|---|
| List | `GET /api/questions?q=&type=`, `/api/tasks?q=` | search + filter |
| Read | `GET /api/<x>/:id` | |
| Create | `POST /api/<x>` | shared Zod schema via `ZodPipe` |
| Update | `PUT /api/<x>/:id` | full replace |
| Delete | `DELETE /api/<x>/:id` | soft delete; shows that use it keep it |
| More | `POST /api/<x>/:id/duplicate` | shows: export/import via `archive` |

## Data model
- Tables `questions`, `tasks` (migration 5 moved embedded questions/tasks out of game configs)
- Stored game config holds **ids** (`questionIds`, `taskId`); API and matches get them **resolved** inline
- Editor edits questions inline: client-made ids → save upserts into the bank (idempotent autosave, unchanged rows untouched)
- "+ From bank" / "Use a task from the library" reuse existing items; duplicate show/import → new copies
- **Snapshot at match start**: the match keeps its resolved copy (`STATE_VERSION` 3)
- Archive v2: inline questions/tasks without ids; v1 files still import

## Steps
- [x] `core/` + `features/` folders, no behavior change
- [x] Zod schemas in `shared`; backend `ZodPipe` + game types; frontend forms validate with the same schemas
- [x] `features/shows`, `questions`, `tasks` (CRUD, search, duplicate, soft delete)
- [x] Game configs reference ids; snapshot in `matches`
- [x] `archive` v2
- [x] Frontend `features/`; question bank + task pages; editor picks from library
- [x] Lint `import/no-cycle` (backend)

## Decided
- Own 10-line `ZodPipe` instead of `nestjs-zod` (no extra dependency, no Swagger needed)
- Bank + inline editing (editing in a show changes the shared question everywhere)
- Keep own `api.ts` + small `useApi` hook (no TanStack Query yet)

## Later
- Tags/categories for questions
- `updatedAt` check against lost edits (two hosts editing at once)
- "Used in N shows" on bank items; media cleanup of unused files
- Lint rule for cross-feature imports in the frontend

## Sources
- NestJS modules (feature modules, narrow exports): https://docs.nestjs.com/modules
- Feature-based NestJS structure, core vs shared: https://encore.dev/articles/nestjs-project-structure-best-practices
- Modular monolith, CQRS only when justified, strangler fig: https://raw.githubusercontent.com/tech-leads-club/agent-skills/main/packages/skills-catalog/skills/(development)/nestjs-modular-monolith/SKILL.md
- `nestjs-zod` (pattern: one schema for validation and types): https://github.com/BenLorantfy/nestjs-zod
- Feature-Sliced Design (layers, import only downward, public `index.ts`): https://feature-sliced.design
