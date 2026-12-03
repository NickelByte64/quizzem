# 05 – Media & sharing

Images, audio and video in games; shows travel between friends as one `.zip`.
Needs 04 (editor to attach media, show JSON format).

## Media
- [ ] `MediaStore` interface; `DiskMediaStore` → `<dataDir>/media/<sha256>.<ext>` (same file stored once)
- [ ] Table `media (id, show_id, hash, mime, size, name, created_at)` – migration 2
- [ ] Upload: `POST /api/shows/:id/media` (multipart, host only), limit ~100 MB, allow image/audio/video only
- [ ] Serve: `GET /media/:id` with range requests (video seeking)
- [ ] Editor: attach media to a question/game, preview
- [ ] Screen plays audio/video, preloads the next game's media; host controls play/pause

## Export / import
- [ ] Format: `show.json` (with `version`) + `media/<hash>.<ext>`
- [ ] Export: `GET /api/shows/:id/export` → `.zip`
- [ ] Import: upload `.zip` → always a **new** show (new ids), media dedupe by hash
- [ ] Pure-JS zip library (e.g. `fflate`): no native module, keeps the one-file app possible
- [ ] Safety: reject paths with `..` (zip slip), cap unpacked size, validate `show.json` like the editor does

## Open
- Starter shows bundled with the app as `.zip`s?
