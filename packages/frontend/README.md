# frontend

React app for Quizzem: host page and editor (`/host…`), TV (`/screen`) and phones (`/play`). See the [root README](../../README.md) for setup and scripts.

- `src/views`: the three live pages.
- `src/features/games`: what each game shows on host, screen and phone.
- `src/features/shows`, `questions`, `tasks`, `categories`, `history`, `media`: the editor and library.
- `src/core`: API calls, the live WebSocket client (reconnect, clock sync), UI parts.
