# 05 – Media & sharing

Images, audio and video in games; shows travel between friends as one `.zip`.
Needs 04 (editor to attach media, show JSON format).

## Media
- [x] `MediaStore` interface; `DiskMediaStore` → `<dataDir>/media/<sha256>.<ext>` (same file stored once)
- [x] Table `media (id, show_id, hash, file, mime, size, name, created_at)` – migration 3
- [x] Upload: `POST /api/shows/:id/media?name=` (raw body, host only), max 100 MB, image/audio/video only
- [x] Serve: `GET /media/:id` with range requests (video seeking), cached forever, sandboxed (CSP)
- [x] Editor: attach media to a question, preview, replace, remove
- [x] Screen shows images/video and plays audio/video; host has play/pause/restart (`host:media`)

## Export / import
- [x] Format: `show.json` (`format: "quizzem-show"`, `version`, `media` map) + `media/<sha256>.<ext>`
- [x] Export: `GET /api/shows/:id/export` → `.zip`
- [x] Import: `POST /api/shows/import` (raw `.zip`) → always a **new** show (new ids), media dedupe by hash
- [x] `fflate`: pure JS, keeps the one-file app possible
- [x] Safety: only `show.json` and `media/<hash>.<ext>` are read, nothing is written by zip path; size caps; `show.json` validated like the editor

## Code
- Backend `src/media/` (store, service, controller), `src/library/show-archive.ts`
- Shared `MediaRef { id, kind, name }` replaces `mediaId` on questions; `ShowState.playback`
- Frontend `games/media.tsx` (per slot), `editor/media-field.tsx`, `lib/api.ts` (`uploadFile`, `downloadFile`)

## Decided while building
- Raw-body uploads instead of multipart: streams to disk while hashing, no multer
- Media sits on the question (not the game); a question may be media only (no text)
- Players see images on their phone; audio/video only play on the screen
- Browsers block sound until the screen page was clicked once: the screen shows "Click once to allow sound"

## Open
- Starter shows bundled with the app as `.zip`s?
- Preload the next question's media on the screen (it is secret until the round starts)
- Clean up files no show uses anymore
