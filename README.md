# Friendle

A multiplayer word-guessing game. Create a room, share the 4-letter code, and everyone
guesses the same word. You see each friend's board fill in live, as colors only, so nobody
can copy answers. No accounts: name and avatar are stored in the browser.

## Stack

- **Bun** as package manager and runtime.
- **SvelteKit** (Svelte 5, adapter-node) for the pages in `src/`.
- **Socket.IO** game server in `server/`. It owns rooms, picks words and checks guesses, so
  the answer never reaches a browser before the round ends.
- **Word lists** in `server/words/` (English and German, see `CREDITS.md`). No external API.
- Rooms live in memory. A restart ends running games, which is fine for a party game.

## Develop

```sh
bun install
bun run dev
```

`bun run dev` starts SvelteKit and the game server together on http://localhost:5173.
Open a second browser window (or a private window) to play against yourself.

## How a game works

1. The host creates a room and picks rounds (1 to 10) and language (English or Deutsch).
2. Everyone gets the same word per round and up to 6 guesses.
3. Solving in N guesses scores 7 − N points. A round ends when every connected player is done.
4. The host starts the next round, and after the last one sees final standings and can play again.

## Deploy to a Hetzner server

Security measures: [SECURITY.md](SECURITY.md).

Step-by-step guide (in German), including a free DuckDNS domain: [DEPLOY.md](DEPLOY.md).

Short version, from the project folder on your machine:

```sh
ssh root@SERVER_IP 'bash -s' < deploy/server-setup.sh   # once: Docker, firewall
./deploy/deploy.sh root@SERVER_IP friendle.duckdns.org   # deploy (domain only the first time)
```

Every push to `main` is checked and deployed by GitHub Actions (`.github/workflows/deploy.yml`); setup in DEPLOY.md.
Caddy gets the HTTPS certificate automatically. Without Docker you can also run
`bun install && bun run build && bun run start` (port 3000) behind any reverse proxy that forwards WebSockets.

## Project layout

```
deploy/
  server-setup.sh  one-time server setup (Docker, firewall)
  deploy.sh        rsync the project to the server and start it
server/
  index.ts      production entry: SvelteKit handler + Socket.IO on one port
  socket.ts     creates the Socket.IO server (also used by vite dev/preview)
  rooms.ts      rooms, host settings, rounds, scoring, input validation
  security.ts   origin check, rate limits, security logging
  words.ts      word lists, random picks, guess scoring
  words/        answer and allowed-guess lists per language
src/
  lib/types.ts  shapes shared by server and client
  lib/socket.ts client connection
  lib/profile.svelte.ts   name, avatar and player id in localStorage
  lib/components/         Board, Keyboard, MiniBoard, AvatarPicker, AvatarBadge
  routes/+page.svelte     home: name, avatar, create or join
  routes/room/[code]/     lobby, game, round results, final standings
```
