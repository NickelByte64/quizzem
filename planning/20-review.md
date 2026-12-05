# 20 – Review before the first game night

A check of the whole code base for stability, user experience, security, performance and developer experience (2026-12-05).
The code itself was not changed. Each finding was checked in the code; line numbers are as of commit `bb3ada9`.

## Summary

The code is in good shape:
- Lint and typecheck are clean.
- All 125 backend tests pass.
- There are no TODOs, and no file is over about 400 lines.
- Saving, restoring, reconnecting, the per-role views (no answers leak to phones) and input checks are solid.

What can still spoil the night is mostly **on the phones and the network**, not in the game logic:
1. Phones look connected while they're not. Taps are then dropped without a word, and the host doesn't see that they're offline.
2. Screens can go to sleep on the phones. Keeping the screen on (wake lock) needs https, so it doesn't work for phones joining over the LAN.
3. One error inside a timer can stop the whole server.
4. Anyone in the Wi-Fi can guess the 4-digit host PIN in about a second, or act as another player.

"Test with real phones on LAN" is still open in [00-plan.md](00-plan.md). A rehearsal with an iPhone and an Android phone is the single most useful thing before the night.

Effort: **S** < 1 h, **M** a few hours, **L** a day or more.

---

## A. Before the game night

### A1. Phones and host must notice when they're offline (stability, UX) – S/M ✅
- **Where:**
  - `frontend/src/core/live/show-client.ts:60`: `send` does nothing unless the socket is open.
  - `frontend/src/features/games/buzzer.tsx:185`: the phone shows "Buzzed!" before anything is sent.
  - `show-client.ts:75-84`: a dead socket is only noticed when the tab becomes visible again or the network comes back.
  - `frontend/src/features/games/show-parts.tsx:79`: the "Offline" badge sits under the host's sticky header (`HostView.tsx:47`, `z-10`), so the host never sees it.
- **Scenario:** a phone moves between access points, so the connection is half-open but still looks fine. The player buzzes and sees "Buzzed!", but the server never got it. The same can happen to the host's "Correct" click.
- **Fix:**
  - `send` returns false when nothing was sent.
  - Buzzer, answer and host buttons are disabled while not connected.
  - The badge goes to `z-50`.
  - In the 15 s ping, reconnect if no message came for about 20 s.
- **As built:**
  - `ShowClient.send` returns false when offline and shows "Not connected: that didn't go through".
  - After every user action the server must answer within 3 s (it always sends a state or an error). If not, the socket was dead: it is replaced and the user is told their last tap may not have arrived.
  - A watchdog every 4 s probes a socket silent for 12 s with a ping and replaces it after 20 s.
  - The phone sets "Buzzed!" only when the buzz was sent. If the buzzer is still open with no winner 2.5 s later, the buzz got lost and the button comes back.
  - While offline, the offline bar spans the top at `z-50` (above the host's sticky header), and the phone and host pages are dimmed and can't be tapped (`offlineClass`). Inputs keep what was typed.
  - Tried in the browser by dropping the page's sends and by pointing new sockets at a dead port.

### A2. Phone screens going dark (UX) – S ✅
- **Where:** `frontend/src/core/ui/wake-lock.ts:9`. `navigator.wakeLock` only exists on https or localhost, and phones open `http://<LAN-IP>`.
- **Fix:**
  - At the least, show a hint on the join screen to turn off auto-lock or keep the screen on.
  - Better: a muted looping video started on the join tap (the usual fallback for this).
- **As built:**
  - `useWakeLock` returns how the screen is kept on: `"lock"` (Wake Lock API: the TV on localhost), `"video"` (fallback) or `"none"`.
  - The fallback records a 2-second video of a 16 px canvas in the browser (MediaRecorder, mp4 or webm), so no video file ships with the app and nothing had to be downloaded. Where recording isn't possible it plays the live canvas stream.
  - The video is muted, looping and inline, 4 px in a corner and nearly invisible. It is (re)started on every tap and whenever the tab becomes visible, since browsers may only start it after a tap.
  - Without the Wake Lock API, the join screen asks players to keep the page open and turn off auto-lock.
  - Tried in the desktop browser over `http://<LAN-IP>`: no Wake Lock API, the video plays and loops, the hint shows. On localhost the API is used and no video is added.
  - **Still to check on real phones** (iPhone and Android): whether the video really keeps the screen on. This is part of the LAN rehearsal.

### A3. An error in a timer must not stop the server (stability) – S ✅
- **Where:**
  - `backend/src/features/matches/show.service.ts:368-375`: the `ctx.schedule` callback runs `fn(); this.changed()` with no try/catch. That covers the buzz decision, answer timeouts and the end of the memory stage.
  - There is no `process.on('uncaughtException')` anywhere. In the packaged app the console window closes, and the error goes with it.
  - Errors in WebSocket handlers are already caught by Nest; only timers are unprotected.
- **Fix:**
  - Wrap the timer callback in try/catch and log the error.
  - Add a process-level handler that writes errors to a log file in the data dir.
- **As built:**
  - Game timers (`ctx.schedule`) catch and log errors, then still send the state, so the clients see whatever the timer changed before it failed.
  - `changed()` runs each listener on its own, so a failing broadcast no longer skips the save, and the other way round.
  - `FileLogger` (`core/app/file-logger.ts`): Nest's console logger, plus errors and warnings appended with time and stack to `<dataDir>/quizzem.log`. Above about 1 MB the file moves to `quizzem.log.old` on start. It is used for the whole app (`Logger.overrideLogger`), and the welcome text says where the log is.
  - `uncaughtException` and `unhandledRejection` are logged and the app keeps running. Node's default would end the process, and with it the evening.
  - 2 tests: a failing timer and a failing listener. 127 backend tests pass.

### A4. Undo and confirmations for the host (UX) – S/M ✅
- **No "no winner":** a wrong game winner can be moved to another team, but not cleared. ±1 fixes the score, but the game still counts as decided for match point (`show.service.ts:191-199`).
- **"End match now" has no confirmation** (`HostView.tsx:204`), and ending is final. The bottom "End match" already asks first.
- **Removing a game or team in the editor** happens at once with no confirmation, and autosave follows 800 ms later (`frontend/src/core/ui/fields.tsx:79`, used in `ShowEditor.tsx:149,188`).
- **Fix:** a "clear winner" button (or a one-step undo of the last host action), plus `confirm()` on the two buttons.
- **As built:**
  - A new `host:clearWinner` message and `ShowService.clearWinner()`: the winner's points (doubled with a double joker) go back, and the game counts as open again for remaining points, match point and "decided".
  - On the host page, "No winner (undo)" appears next to the winner buttons once a game has a winner.
  - "End match now" asks first, like "End match".
  - Removing a team or a game in the editor asks first, naming it.
  - 1 test (with a double joker). 128 backend tests pass. Undo and both editor confirmations tried in the browser.

### A5. Brute-forcing the host PIN (security) – S ✅
- **Where:**
  - `backend/src/core/auth/host-pin.ts:29`: 4 digits (9000 values), never changed.
  - The checks in `show.gateway.ts:69` and `host-pin.guard.ts:10` have no attempt limit.
- **Scenario:** a guest's phone tries every PIN over one WebSocket in about a second. With the PIN it can change scores, read every answer in the question bank and delete shows. The same works in any café or hotel Wi-Fi the laptop is on.
- **Fix:**
  - A delay after each wrong PIN, and a lockout per IP after about 10 failures.
  - Use 6 characters.
  - Optionally, a new PIN on every start, or a "change PIN" option and a logout.
- **As built:**
  - `core/auth/pin-attempts.ts` checks every host PIN, for REST (`HostPinGuard`) and WebSocket (`hello`), by the socket's remote address (headers could be faked).
    - After 5 different wrong PINs the address is locked out for 30 s, then twice as long with each further wrong PIN, up to 15 min. While locked, even the right PIN is refused; the right PIN afterwards clears everything.
    - The same wrong PIN again (a stale saved one, sent with every request) counts only once, so a host with an old saved PIN doesn't lock themselves out.
    - PINs are compared in constant time (SHA-256 plus `timingSafeEqual`).
  - REST answers 429 while locked out. The host pages then show the PIN form with "Too many wrong PINs. Try again in N s." The live host page shows the same message as a toast.
  - New installs get a 6-digit PIN. Existing ones keep theirs: with the lockout, even 4 digits can't be guessed in an evening.
  - Behind the Vite dev proxy all clients share one address; the packaged app sees each device.
  - 4 tests. 132 backend tests pass. Tried against the running backend over REST, WebSocket and the host pages.
  - Not done: "change PIN" and logout (optional, see C6).

### A6. Second app instance on the same data (stability) – S ✅
- **Where:** `backend/src/main.ts:34,39-49`. If port 3000 is busy, the app quietly takes 3001. Both instances restore the same match and overwrite each other's saves.
- **Scenario:** the host double-clicks the exe twice. Their browser opens on :3001 while the phones are on :3000.
- **Fix:** a lock file in the data dir. If Quizzem already answers on the port, open the browser there and quit.
- **As built:**
  - `core/app/single-instance.ts`: in production (the packaged app and `pnpm start`), before Nest starts, the app creates `<dataDir>/quizzem.lock` exclusively with its pid, and adds its port once listening.
  - A second start that finds a live process whose `/api/info` answers `app: "quizzem"` (new field) opens the running host page and exits. It never touches the database.
  - An instance that is still starting is waited for (up to 15 s).
  - A lock of a dead process, of a live one that never answers (pid reused after a crash), or an unreadable one is taken over.
  - The lock is removed on a normal exit. When the app is stopped by a signal it can stay behind; the next start sees the dead pid and takes over.
  - Development (fixed port, watcher restarts) is unchanged.
  - 5 tests. 137 backend tests pass. Tried with two real production starts (a separate port and data folder): the second found the first and exited, and after killing the first, a new start took over.

### A7. Readable from the sofa (UX) – S ✅
- **Where:**
  - The TV scoreboard is rendered without `big` (`ScreenView.tsx:45`): team names are `text-sm`.
  - The QR code is 128 px and the join URL `text-xs` (`ScreenView.tsx:78-80`).
  - The arrow buttons in the order game are 32 px on phones (`order.tsx:131`, reusing the editor's `ItemButtons`).
- **Fix:**
  - Pass `big` to the scoreboard.
  - Make the QR code about 200 px or more.
  - Use buttons of at least 44 px on phones.
- **As built:**
  - TV scoreboard `big`: team names 14 → 24 px, scores 30 → 72 px, and a bigger joker badge. The show title is 36 px.
  - QR code 128 → 256 px with the join URL at 20 px until the first game has a winner (joining time), then 160 px. Player lists 14 → 20 px.
  - `ItemButtons large` (48 px, `touch-manipulation`) for the order game's arrows on phones. The editor keeps the small ones.
  - Measured on the screen at 1920×1080. The phone arrows were not tried in a running order game.

---

## B. Soon after (stability and fairness)

### B1. Buzzer fairness after a phone sleeps – S ✅
- **Where:** `frontend/src/core/live/clock-sync.ts:16,37-41`. Clock samples are never thrown away, not on reconnect and not on wake. After a sleep the phone clock is off, so an old sample can let the phone claim its press was up to 500 ms earlier than it was (the server's cap, `engine.ts:93`).
- **Fix:** clear the samples in `start()` and on becoming visible, and drop samples older than 60 s.
- **As built:**
  - `ClockSync.start()` clears the samples. It runs on every reconnect, and now also when the page becomes visible again: `ShowClient.onWake` restarts the clock with a fresh burst of pings.
  - Samples carry their `Date.now()` time (the wall clock keeps running while the phone sleeps), and samples older than 60 s are dropped before picking the best one.
  - The last offset stays usable until the first new pong, so a buzz right after waking still gets a timestamp.
  - Checked in the browser with controlled times: a 30 s old sample is still used, a 61 s old one is dropped. 5 pings go out on start.

### B2. Restore running timers after a restart – M ✅
- **Where:** timers only live in memory (`show.service.ts:128,384`).
- **After a restart, or a switch to another game and back:**
  - The memory stage stays until the host clicks "Hide and ask now".
  - The answer timeout never fires.
  - Phones that buzzed in the last 150 ms stay on "Buzzed!" (`buzzer.tsx:178-183`).
- **Fix:** on `load()`, re-arm timers from the saved deadlines (`memorizeEndsAt`, `buzzer.deadline`), and reset "pressed" on the phone when the server has no buzz from it.
- **As built:**
  - `GameModule.resume?(ctx)`, called by `ShowService.load()` (restart, new match) and `setGame()` (coming back to a game). Errors are caught and logged.
    - Buzzer quiz and board (`resumeBuzzer`): the memory stage, and the answer timer of a locked buzzer from `buzzer.deadline`.
    - Answer games: only the memory stage. Their deadline needs no timer, because it is checked when answers arrive.
  - A deadline that passed meanwhile fires at once.
  - Phones stuck on "Buzzed!" come back on their own after 2.5 s (built in A1).
  - 4 tests: restart during the memory stage, a memory stage overdue after a restart, restart during the answer timer, and switching games and back. 149 backend tests pass.

### B3. "Not saved" warning for the host – S ✅
- **Where:** `backend/src/features/matches/match.service.ts:140-147`. A failed save (disk full) is only logged.
- **Fix:** a "Not saved!" banner in the host view.
- **As built:**
  - `MatchService.save()` reports each result to `ShowService.setSaveProblem()`: the error text on failure, `undefined` on success.
  - The problem is kept outside the match state (never saved) and sent only to the host as `ShowState.saveProblem`. The host page shows a red "⚠ Not saved! …" line under its header until a save works again.
  - Change listeners now get `persist`. Changes outside the match state, like this one, are only sent to the clients and don't trigger another save.
  - 1 test (it runs for each database type). 139 backend tests pass. The banner was not tried with a real failed save.

### B4. Smaller images for the phones – M ✅
- **Where:** uploads are kept as they are, up to 100 MB (`media.service.ts:6`). Phones get the full file (`media.tsx:22`, `memorize.tsx:15`, the map).
- **Scenario:** a 6 MB photo to 15 phones is about 90 MB over Wi-Fi at the moment the question opens. Phones show the picture seconds apart.
- **Fix:** keep a copy of about 1280 px at upload time for the phones. Preload the next question's media on the screen.
- **As built (a different way than planned):**
  - Pictures are scaled down in the browser before the upload (`features/media/shrink-image.ts`, used by `MediaField`, which every media upload goes through). That way the server needs no image library: native modules would break the one-file app.
  - The longest side becomes 1920 px, sharp on a Full HD TV, so one version serves the TV and the phones. Output is WebP at quality 0.85, which keeps transparency. Browsers that can't encode WebP (Safari) produce JPEG for photos and keep PNGs as they are.
  - Files under 400 KB, GIFs and SVGs, and anything that wouldn't get smaller stay unchanged.
  - Tried in the browser: a 10 MB 4000×3000 noise JPEG (the worst case) became a 1.1 MB 1920×1440 WebP. Real photos get much smaller.
  - **Not done:** pictures uploaded earlier stay as they are (upload them again to shrink them), and the screen doesn't preload the next question's media.
  - **Earlier uploads (added later):** the show library lists pictures still above 400 kB (`GET /api/media/large-images`) and offers "Make them smaller": the browser shrinks each one the same way and sends it back with `PUT /api/media/:id`, which keeps the id (so questions, shows and a running match keep working) and only accepts a smaller picture. The old file stays on disk (files are shared by content hash). (`shrink-old-pictures.tsx`, `MediaService.replaceImage`.)
  - **Preloading (added later):** the screen's state carries `preload`, the ids of every picture in the current and the next game (`imageIds` in `show.service.ts`; never sent to phones). `ScreenView` loads them in the background, three at a time; media are cached for a year, so a new question's picture shows at once. Audio and video are not preloaded (already `preload="auto"` when shown).

### B5. Answers leak through media (game integrity) – S/M ✅
- **The file name goes to everyone:** the original file name is in every state message (`media.service.ts:21`). A file named `eiffel-tower.jpg` gives the answer away. Removing `name` for everyone except the host is cheap.
- **The original is public during reveals:** blur, zoom, pixelate and reversed audio happen in the browser, and `/media/:id` serves the original. A player who opens the link sees the sharp picture.
- **Fix:** serve a prepared version during the reveal, or accept that and say so.
- **As built (file name only):**
  - `hideMediaNames` in `show.service.ts` drops `name` from every media ref in the current game view for everyone except the host, wherever a game puts one (question, memorize stage, items, options).
  - The host still sees names, for example on the media controls. Everyone else's frontend never showed them.
  - 2 tests. 141 backend tests pass.
- **As built (reveals):**
  - While a gradual reveal runs (blur, zoom, pixelate, reversed audio, snippets), phones get no media ref at all, so they have no `/media/:id` link to open. They show "👀 Watch the screen", as before. Once the reveal is done, they get the media again.
  - The screen still gets the original, which it needs for the effect.
  - Remaining gap: a player who opens `/screen` on their phone (no login) sees the media id there. Closing it would need a login for the screen or a separately prepared reveal file.
- **As built (screen login):** a screen opened from another device (not the host computer) now needs the host PIN, the same check and lockout as the host page; the TV on the host laptop opens without one. So `/screen` on a phone no longer shows the reveal media. (`isLoopback` in `pin-attempts.ts`, the screen's `hello` in `show.gateway.ts`, the PIN form in `ScreenView`.)
  - 1 test. 154 backend tests pass.

### B6. Acting as another player (security, fairness) – M ✅
- **Where:**
  - Every player's id goes to all clients (`show.service.ts:330`).
  - The id is also the only thing needed to reconnect as that player (`show.gateway.ts:76-79`).
- **Scenario:** a guest takes a rival's id and buzzes or answers in their place.
- **Related (UX):** rejoining in a new browser creates a "ghost" player (`show.service.ts:159-167`).
- **Fix:**
  - A secret token per player, given out on join and needed for `hello`; only a public id is sent around.
  - Let a returning player take over an offline player with the same name and team.
- **As built:**
  - `MatchState.playerSecrets` (playerId → 128-bit random secret) is saved with the match but never part of any view. Only the player's own connections get theirs, as `Me.secret`.
  - The phone stores it (`quizzem.playerSecret`) and sends it with `hello`. `ShowService.claimPlayer` accepts a player id only with its secret; otherwise the phone gets the join form.
  - Players of older saves have no secret yet: the first phone to say hello gets one.
  - Joining with the same name (any case) and team as an **offline** player takes over that seat with a new secret. The old secret stops working, and any other connection still on that seat goes back to the join form. A player who is online is never taken over.
  - A new match keeps the secrets of the players it keeps. Removing a player drops their secret.
  - Old pages (fixed later): the secret is only required once the phone has sent it back (`MatchState.confirmedPlayers`). A new page does that right after it gets one (a second `hello`). A phone still running an older page never sends it, so its id keeps working and it no longer loses its seat on reload. A wrong secret never works, and new matches keep the confirmations.
  - 4 tests. 153 backend tests pass. Tried live: a socket with only Mia's (public) id got the join form, and rejoining as Mia/Red took over her seat and kept it after a reload.

### B7. Limits against a flooding phone (security, performance) – S/M ✅
- **Unlimited joins:** joins have no cap, and fake players carry over into the next match (`show.service.ts:159`, `match.service.ts:95`).
- **Ignored commands still cost a full send:** every command, even an ignored buzz, sends the full state to every client and schedules a save (`show.service.ts:310`).
- **Unchecked command names:** `mod.player[name]` also finds `toString`, `constructor` and the like (`show.service.ts:297,302`).
- **Fix:**
  - Cap players at about 100.
  - Limit messages per socket to about 20/s.
  - Handlers report whether anything changed, and only then is the state sent.
  - Check names with `Object.hasOwn`.
- **As built:**
  - Up to 100 players (`MAX_PLAYERS`), and up to 10 joins per device address and minute (in the gateway).
  - Flood limit: a socket sending more than 30 messages in a second is closed and logged. An honest client sends a few per second at most, and reconnects.
  - Player commands that leave the game's play state unchanged (a late or second buzz, a joker request that already exists) are neither broadcast nor saved. The gateway still answers the sender with its state, because the client expects a reply after every tap (A1).
  - Command names are checked with `Object.hasOwn`.
  - Fake players (fixed later): the host page has "Remove offline players (n)", which asks first (`host:removeOfflinePlayers`). It removes every player who isn't connected, with their secrets, in one click, before or after a new match. Players who are just locked out for a moment can join again under the same name.
  - 3 tests. 145 backend tests pass. Tried live: 50 messages at once closed the socket, and the 11th join from one address was refused.

### B8. Small buzzer fixes – S ✅
- **Stale timer:** `closeBuzzer` doesn't cancel the pending decision (`buzzer.game.ts:230`). Closing and reopening within 150 ms can decide the next buzz too early. Fix: a token, as already used for the answer timer.
- **Buzz window:** 150 ms (`buzzer.game.ts:8`) is tight for phones in Wi-Fi power saving. 250–300 ms is safer.
- **As built:**
  - A `decideToken` that only ever counts up: every opening of the buzzer and every first buzz takes a new one, and a decision timer only decides if its token is still current. After a close and reopen, the next buzz gets the full window.
  - `BUZZ_WINDOW_MS` 150 → 250.
  - 1 test. 142 backend tests pass.

---

## C. Later (polish, developer experience)

### C1. CI and scripts – S ✅
- There is no CI (`planning/08-ship.md`, "Open").
- The root `package.json` has no `lint`, `typecheck` or `format` scripts.
- `pnpm -r exec tsc --noEmit` checks nothing in the frontend, because its `tsconfig.json` has `"files": []`; it needs `tsc -b`.
- Only the backend has Prettier.
- There is no `db:reset` script (today you delete `packages/backend/.data` by hand).
- **As built:**
  - Root scripts: `pnpm typecheck` (builds shared, then `typecheck` in every package; the frontend uses `tsc -b`), `pnpm lint`, `pnpm test`, `pnpm format` / `format:check`, `pnpm check` (all of them) and `pnpm db:reset` (`scripts/db-reset.mjs`, deletes only `packages/backend/.data`).
  - Prettier for all packages from the root (`.prettierrc.json`: 160 columns; single quotes in backend, shared and scripts, double quotes in the frontend). All code was formatted once.
  - `.github/workflows/ci.yml`: on pushes to main and on pull requests, install, typecheck, lint, format check, test and build (Postgres tests use the in-process PGlite, so no database service). `packageManager` pins pnpm.
  - Not done: release builds per OS (still "Open" in `08-ship.md`).

### C2. Tests – M ✅
- Frontend and shared have no tests.
- The e2e config (`vitest.config.e2e.ts`) exists, but there are no e2e tests.
- Missing: one e2e test that starts the app, connects host, screen and two phones over WebSocket, and plays a short show to the end. It would also cover the PIN, join and reconnect.
- **As built:**
  - `backend/src/show.e2e-spec.ts` (`pnpm test:e2e`): builds and starts the real backend on a free port with a temporary data folder, makes a show over REST (PIN checked), then a host, a screen and two phones play it over WebSocket: wrong PIN refused, joining, buzzer (question hidden from the screen until the round starts, no answer on phones), a phone dropping and taking back its seat with its secret, multiple choice answers and reveal, game wins, end of match with the final scores. Runs in about 2 s; in CI after the build.
  - Frontend: Vitest for the pure helpers (`pnpm test` in `packages/frontend`): text colors, reveal timing and points, answer counts and joker points. Shared has no tests of its own; its schemas and messages are tested through the backend.

### C3. READMEs – S ✅
- `packages/backend/README.md` and `packages/frontend/README.md` are still the Nest and Vite templates, and there is no root README.
- A short one would cover: setup, dev URLs, the dev PIN in `.env.development`, the data dir, `pnpm app` and tests.
- **As built:** a root `README.md` (game night steps, data folder, dev setup and URLs, checks, packages, environment variables) and short backend/frontend READMEs that describe their folders and point to it. Prettier now accepts CRLF files too (`endOfLine: auto`), as Git on Windows checks them out that way.

### C4. Duplicated frontend code – S ✅
- `resultText` is copied in `answers.tsx:160`, `order.tsx:150`, `match.tsx:212` and `map.tsx:131`.
- `OrderHost` and `MatchHost` are nearly the same.
- Move both into `common.tsx`.
- **As built:** one `roundResultText` in `helpers.ts` (used by answers, order, matching and map), and `ArrangeHost` / `ArrangeScreen` in `common.tsx` for the order and matching games (each passes its own solution, item board and score text). Also `buttonVariants` moved to `button-variants.ts`, so the frontend lint has no warnings left.

### C5. Performance details – S each ✅
- **Bundle:** one 486 KB chunk (149 KB gzipped), served without compression, so phones also load the editor. Fix: gzip/brotli, and `lazy()` for the `/host/*` editor pages.
- **Pixelate reveal:** its canvas is the image's full size and is redrawn every 100 ms (`reveal.tsx:44-60`). Fix: cap it at about 1280 px.
- **Reversed audio:** opens a new `AudioContext` per question and never closes it, and has no `.catch` (`reveal.tsx:75-88`).
- **Countdown timers on phones:** they tick even with no deadline (`helpers.ts:21`, `buzzer.tsx:34`, `common.tsx:27`).
- **SQLite:** add `PRAGMA synchronous = NORMAL` (safe with WAL). The WAL file itself is fine: it is limited to about 4 MB and cleaned up on shutdown.
- **Show import/export:** blocks the server for seconds with big files (`show-archive.ts`). Don't do it during a show, or switch to async.
- **As built:**
  - The app serves its pages brotli- or gzip-compressed (Node's own zlib; hashed assets are compressed once and kept). Measured: the main script 225 KB → 60 KB (brotli) / 70 KB (gzip).
  - Every page is its own chunk (`lazy()` in `App.tsx`): phones no longer load the editor.
  - Pixelate reveal: canvas at most 1280 px.
  - Reversed audio: the `AudioContext` is closed when the question ends, and a file that can't be decoded says so instead of "Loading…" forever.
  - `useServerNow(…, null)` stops ticking: countdowns without a deadline, a finished reveal, the "worth n points" line outside a running reveal, and a physical game without a timer.
  - SQLite: `PRAGMA synchronous = NORMAL`.
  - Show export/import zip and unzip in 1 MB pieces with a pause for the server in between (fflate's streaming API); a test checks that the event loop keeps turning during a 3.5 MB round trip.

### C6. More security hardening (small for the LAN case) – S ✅
- **Origin/Host check:** the WebSocket accepts any origin and any Host header (`show.gateway.ts:24`). A web page open on the host laptop could connect to `ws://localhost`. Fix: `verifyClient` with an allowlist of localhost and the LAN IPs.
- **Security headers:** none on the app pages (`core/app/frontend.ts:117`). Fix: `X-Frame-Options: DENY`, a CSP, and turning off `x-powered-by`.
- **Body size:** 5 MB JSON bodies are parsed before the PIN check (`main.ts:21`). Use a small global limit.
- **PIN comparison:** use `timingSafeEqual`.
- **Dependencies:** `pnpm audit --prod` finds only one low issue, in a build-time tool.
- **As built:**
  - Host names: every HTTP request and WebSocket must use a local host name (IP address, localhost, a name without dots or with a home-network suffix such as `.fritz.box`, this computer's name, or one listed in `QUIZZEM_HOSTS`); others get 421. That stops DNS rebinding. (`core/http/local-hosts.ts`)
  - WebSocket `verifyClient`: a browser's `Origin` must be the address the page came from, so a web page elsewhere on the host laptop can't connect (401). Clients without `Origin` (scripts) still can, as before.
  - Security headers on the app's pages: a CSP (scripts only from the app, no framing), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`; `x-powered-by` is off. Checked in a production build: no CSP violations on host and screen.
  - JSON bodies: 100 kB everywhere; 5 MB only for saving a show with the right PIN (`core/http/json-bodies.ts`). `express` is now a direct dependency for that (the version Nest already used).
  - PIN comparison: already constant-time since A5 (`samePin`).
  - Dependencies: not re-audited (the earlier result stands).
  - Also: a socket closed for flooding is logged once, not once per queued message.

### C7. UX details – S each ✅
- **Host page:** the PIN form flashes while connecting (`HostView.tsx:23-31`).
- **Answer count:** "X of N answered" counts players who are offline.
- **Answer inputs:** they stay open past the deadline until the next state arrives.
- **Shortcuts:** no keyboard shortcuts for the host (Space = next, arrows = game, 1–n = team wins).
- **Screen:** no fullscreen button.
- **Contrast:** the yellow default team color has low contrast with white text.
- **Editor errors:** one combined message instead of per-field errors.
- **Not a finding:** the UI is English only (`lang="en"`). That's just a note.
- **As built:**
  - Host page: with a saved PIN it shows "Connecting…" and asks for the PIN only once the server says it's wrong (or locked out, with the message).
  - Answer count: "n of N answered" counts connected players, plus anyone who answered and then dropped off (`answerTotal`).
  - Answer inputs close at the deadline on the phone itself (`useAnswersOpen` ticks while a deadline runs).
  - Host shortcuts (`core/ui/host-keys.ts`): Space = the round's next step (start, reveal, next round), ←/→ = game, 1–9 = round winner, 0 = nobody. Each key clicks the button marked `data-key`, so it does exactly what the button does; ignored while typing. A hint line shows on devices with a mouse. Round winner rather than game winner on the digits: it's the frequent action, and awarding a game stays a deliberate click.
  - Screen: a fullscreen button (and the F key), hidden while in fullscreen.
  - Contrast: text on team and category colors is white where it reaches 3:1, else near-black (`textOn` in `core/ui/colors.ts`), e.g. the default yellow and any light color picked in the editor.
  - Editor errors: every problem is listed with where it is (up to four, then "and n more"), instead of only the first. Marking the field itself is not done.

---

## Checked and found solid
- **Saving:** at most every 250 ms, in order, flushed on shutdown, and restored with version migration.
- **Reconnect:** server heartbeat, client backoff, reconnect on wake, playerId kept, duplicate tabs handled.
- **Per-role views:** answers, correct options and solutions only go to the host or after the reveal.
- **Input checks:** Zod on REST, hand checks on WebSocket messages, 1 MB WebSocket limit, bad JSON ignored.
- **Media:** type checks, files named by hash (no path traversal), `nosniff` plus a sandbox CSP (no script from SVG), range requests.
- **Zip import:** no zip slip, and sizes are capped.
- **Database:** queries go through Knex with bindings everywhere.
- **Simultaneous buzzes:** sorted by press time, and double clicks are guarded.
- **Message size:** state messages are a few KB, and building them is cheap for about 20 clients.

## Suggested order
1. A1–A3 (offline feedback, screen lock, timer crash). Then rehearse with real phones on the LAN.
2. A4–A7.
3. B1, B3, B5 (file name), B8: small and cheap.
4. The rest of B as needed, then C.
