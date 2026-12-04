# Spotter's Atlas — Where's Waldo (A Photo Tagging App)

A full-stack React + Serverless API seek-and-find game built for [The Odin Project — Where's Waldo (A Photo Tagging App)](https://www.theodinproject.com/lessons/react-new-where-s-waldo-a-photo-tagging-app), including the **Extra Credit** multi-scene gallery.

## Features

- **3 Custom-Illustrated Seek-and-Find Scenes (Extra Credit):**
  1. **Sunlit Boardwalk Pier** (*Easy*, 3 targets) — Captain Coral, Barnaby Pelican, Professor Lime
  2. **Lantern Night Market** (*Medium*, 4 targets) — Mochi the Chef, Master Indigo, Saffron Acrobat, Jade Teapot
  3. **Clockwork Grand Station** (*Hard*, 4 targets) — Inspector Brass, Pip the Owl, Lady Vermilion, Baron Cogsworth
- **Screen-Size-Normalized Photo Tagging:** Clicks normalize to `[0, 1]` against the uncropped rendered image bounds, working accurately across desktop, tablet, mobile, and zoomed views.
- **Targeting Reticle & Edge-Clamped Character Dropdown:** Clicking the scene pops a reticle and dropdown showing only remaining unfound characters with cropped reference portraits; menus flip inward near edges and dismiss on outside click or `Escape`.
- **Server-Side Coordinate Validation & Anti-Cheat Timing:** Target bounding boxes stay strictly on the server (never exposed in client bundles or `/api/scenes`). Starting a round opens an anonymous DB-backed session (`started_at` recorded server-side); finding the final target locks `finished_at` and computes the authoritative `duration_ms`.
- **Top 10 Per-Scene Leaderboards:** Completing a scene displays the server-verified time and prompts qualifying players to submit their name (enforced once per completed session).
- **Dual-Mode Database Persistence:** Uses Node 22's built-in `node:sqlite` (`data/waldo.sqlite`) for zero-config local development and tests, and automatically uses PostgreSQL (`pg`) when `DATABASE_URL` / `POSTGRES_URL` is attached on Vercel (e.g., Neon Postgres).

## Project Structure

```text
Where's Waido/
├── api/
│   └── index.js                # Catch-all Vercel Serverless Function entrypoint
├── server/
│   ├── app.js                  # Shared HTTP router (used by both Vercel and local dev)
│   ├── devServer.js            # Local API dev server (port 3001)
│   ├── gameService.js          # Coordinate hitbox validation, server timer, Top 10 logic
│   ├── data/scenes.js          # Server-only scene metadata & pixel-verified hitboxes
│   ├── db/
│   │   ├── index.js            # Adapter selector (Postgres in prod, SQLite locally)
│   │   ├── postgresAdapter.js  # PostgreSQL adapter (Neon / Vercel Postgres)
│   │   └── sqliteAdapter.js    # Local SQLite adapter (Node built-in node:sqlite)
│   └── __tests__/gameApi.test.js
├── public/
│   ├── scenes/                 # 3 custom 1376x768 seek-and-find illustrations
│   └── portraits/              # 11 pixel-cropped target reference avatars
├── src/
│   ├── api/waldoApi.js         # Frontend REST client
│   ├── components/             # Layout, SceneCard, SceneBoard, TargetingOverlay, VictoryModal, LeaderboardTable
│   ├── pages/                  # HomePage, GamePage, LeaderboardPage, NotFoundPage
│   ├── styles/global.css       # Warm Illustrated Atlas design system
│   ├── utils/                  # Coordinate normalization & time formatters
│   └── __tests__/              # Vitest + React Testing Library test suite
├── scripts/dev.js              # Starts API server + Vite together
└── vercel.json                 # Vercel /api + SPA fallback rewrites
```

## Local Development

Requires **Node.js 22+**.

```bash
npm install
npm run dev      # Starts API on :3001 and Vite frontend on :5173
npm test         # Runs backend + frontend Vitest suites
npm run lint     # Runs oxlint across src, server, and api
npm run build    # Builds production bundle to dist/
```

## Production Deployment (Vercel + Neon Postgres)

1. Deploy with `vercel --prod`.
2. In your Vercel project dashboard, open **Storage → Create Database → Neon (Serverless Postgres)** and connect it to the project (this injects `DATABASE_URL` / `POSTGRES_URL`).
3. Trigger a redeploy (`vercel --prod`) — tables and the 3 scenes seed automatically on the first request.
