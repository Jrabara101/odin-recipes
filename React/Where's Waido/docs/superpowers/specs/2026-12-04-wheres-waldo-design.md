# Design Document: Where's Waldo — Photo Tagging Atlas

**Date:** 2026-12-04  
**Project Directory:** `c:\Users\Admin\odin-recipes\React\Where's Waido`  
**Scope:** Full Project (Frontend SPA + Serverless API + Database + Custom Artwork + Deployment)

---

## 1. Intent & Why

This project completes [The Odin Project — Where's Waldo (A Photo Tagging App)](https://www.theodinproject.com/lessons/react-new-where-s-waldo-a-photo-tagging-app), including the **Extra Credit** multi-scene selector, inside the user's `odin-recipes` learning repository.

The goal is to tie together front-end React interactivity (normalized photo clicking, targeting reticle, dynamic dropdowns, persistent markers, live feedback) with a real backend that protects target coordinates, tracks anonymous player rounds server-side so times cannot be spoofed, and persists per-scene high scores in a database — deployed as a live, publicly playable web app.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Multi-Scene Seek-and-Find (Extra Credit):** 3 original, custom-generated, high-detail crowded scenes spanning Easy, Medium, and Hard difficulty, each with 3–4 hidden targets and cropped character reference portraits.
- **Screen-Size-Independent Photo Tagging:** Clicking anywhere on a scene opens a targeting reticle and an adjacent dropdown of remaining unfound characters (edge-clamped so it never clips outside the scene/viewport; dismissed by clicking away or pressing `Escape`). Click positions are normalized to `[0, 1]` relative to the rendered `<img>` bounds so hit detection works accurately across all screen widths and aspect ratios.
- **Server-Side Coordinate Validation:** Target bounding boxes live exclusively on the backend and are never leaked in client bundles or scene-list responses. Each guess is validated via API; misses trigger non-blocking feedback and close the targeting box, while hits place a permanent marker pin at the character's verified coordinates and check the character off the HUD.
- **Tamper-Resistant Anonymous Timing:** Starting a scene creates an anonymous server-side game session recording `started_at` on the server. When the final target is found, the server locks `finished_at` and computes the authoritative `duration_ms`.
- **High Scores Modal & Per-Scene Leaderboards:** Completing a scene shows the server-verified time and, when the player qualifies for that scene's Top 10 leaderboard, prompts them to enter a display name and saves their score (strictly one submission per completed session).
- **Automated Verification & Live Deployment:** Comprehensive unit/component/API tests (Vitest + React Testing Library), clean linting (`oxlint`), pushed to GitHub, and deployed to Vercel under the user's active account (`jrabara101`).

### Non-Goals
- User authentication, accounts, or saved cross-device player profiles (players are anonymous by design).
- User-uploaded scenes or an admin map-editor UI.
- Real-time multiplayer races or WebSockets.
- Official copyrighted Martin Handford *Where's Waldo* artwork (the user opted for 3 original custom-generated scenes).

### Anti-Goals
- **Leaking answers to the browser:** Never expose target coordinates in `GET /api/scenes`, HTML, or static frontend files.
- **Client-trusted timing or scores:** Never accept `durationMs` or `isCorrect` from the browser; never allow posting to the leaderboard without a completed, unsubmitted server session.
- **Coordinate drift across viewports:** Never apply CSS cropping (`object-fit: cover`) or padding mismatches to the image element used for `getBoundingClientRect()` normalization.
- **Unverifiable or invisible targets:** Never guess coordinates blindly. Every generated scene must be visually inspected and pixel-verified so stored hitboxes sit squarely on clearly visible, recognizable targets, and target portraits must match the actual figures in the scene.

---

## 3. Constraints

- **Workspace & Stack Consistency:** Lives in `c:\Users\Admin\odin-recipes\React\Where's Waido` (preserving the user's folder name). Follows sibling project conventions from `React/Shopping Cart` (React 19, Vite 8, React Router 8, `lucide-react`, Vitest, React Testing Library, `oxlint`).
- **Local Environment & Built-In Tooling:** Windows 11, Node.js `v22.23.2` (includes built-in `node:sqlite`), npm `10.9.8`, Vercel CLI `66.6.0` (authenticated as `jrabara101`). GitHub CLI (`gh`) token is currently expired, so pushing to GitHub will use existing `git` credentials or prompt re-auth if needed. Artwork generation uses the built-in `image-generator` tool (no external user API key required), paired with local Node/image-processing scripts for coordinate-grid visual verification and cropping character portraits from the generated PNGs.
- **Production Persistence on Vercel:** Production runs against a free Neon PostgreSQL database attached to the Vercel project (`DATABASE_URL` / `POSTGRES_URL`). Local development and automated tests use Node's built-in `node:sqlite` (`data/waldo.sqlite` in dev, `:memory:` in tests) with zero cloud setup required. If deployed to Vercel before `DATABASE_URL` / `POSTGRES_URL` is attached, API endpoints fail explicitly with a clear `503` configuration message rather than using an unreliable ephemeral `/tmp` file.
- **Staged Assignment Discipline:** Build and verify the frontend targeting box, dropdown, and coordinate normalization cleanly with a decoupled API client, then wire it to the real backend API.

---

## 4. Approaches Considered

| Approach | Description | Tradeoffs |
|---|---|---|
| **Option 1: React (Vite) + Vercel `/api` Serverless Functions + SQLite (local) / Postgres (prod)** *(Picked)* | Single JS repo matching `Shopping Cart`. Serverless `/api` routes handle scenes, sessions, coordinate checks, and scores. Repository layer uses Node's built-in `node:sqlite` locally and `pg` when `DATABASE_URL` is configured. | **Pros:** Single repo, single `vercel --prod` deploy to one URL using active `jrabara101` account, zero-config local SQLite dev/tests. **Cons:** Durable production persistence requires attaching a free hosted Postgres DB (Neon) in Vercel. |
| **Option 2: React (Vite) + Ruby on Rails 7.2 API + SQLite / Postgres** | Separate `frontend/` (Vite) and `backend/` (Rails `--api`) matching `Odin Book`. | **Pros:** Reinforces Odin Project Rails curriculum with ActiveRecord migrations. **Cons:** Two runtimes/servers locally, and Vercel cannot host Rails — requires a second host (Render/Fly.io) for the API. |
| **Option 3: React (Vite) + Node/Express API + SQLite / Postgres** | Single JS language across `client/` + `server/` with persistent Express server. | **Pros:** One language, traditional server lifecycle. **Cons:** Still requires a separate persistent backend host (Render/Railway/Fly) rather than single-command Vercel deployment. |

**Why Option 1 was chosen:** The user selected Option 1 to get a clean, unified React + backend deployment on their existing Vercel account while keeping local development and testing completely self-contained.

---

## 5. Decided Specification

### 5.1 User-Decided Choices
- **Scenes & Artwork:** 3 custom-generated seek-and-find scenes (covering the Extra Credit scene picker), rather than a single scene or user-supplied photos.
- **Architecture:** Option 1 — Vite + React frontend paired with Vercel `/api` serverless endpoints, SQLite locally and PostgreSQL in production.
- **Production Persistence:** Attach a free Neon PostgreSQL database on Vercel (`DATABASE_URL` / `POSTGRES_URL`) during deployment for durable, ACID-backed game sessions and Top 10 leaderboards (no ephemeral `/tmp` fallback in production).

### 5.2 Agent Calls (Defaults Proposed for User Review)
Every item below is an agent proposal that the user can adjust before planning:

1. **Three Scene Themes & Difficulty Progression *(Agent Call)*:**
   - **Scene 1 — Sunlit Boardwalk Pier** (*Easy*, 3 targets): Bright coastal carnival boardwalk with stalls, visitors, kites, and performers.
   - **Scene 2 — Lantern Night Market** (*Medium*, 4 targets): Bustling glowing street market packed with food carts, lanterns, vendors, and shoppers.
   - **Scene 3 — Clockwork Grand Station** (*Hard*, 4 targets): Sprawling Victorian brass-and-glass railway concourse filled with travelers, luggage, clocks, and steam trains.
   - *Artwork Calibration Rule:* Generate each scene at high resolution (landscape ~16:9 / 3:2) with crisp, distinctive hidden targets. Visually inspect each generated image with a coordinate-grid verification script, record exact normalized bounding boxes (`minX`, `maxX`, `minY`, `maxY` + center `x`, `y`), and crop each character's HUD portrait thumbnail directly from the verified region of the final image so players search for the exact figure they see in the HUD.

2. **Leaderboard Qualification Rule *(Agent Call)*:**
   - Top **10** fastest verified times per scene.
   - A completed round qualifies (`qualifiesForLeaderboard: true`) if fewer than 10 scores exist for that scene OR the player's server-computed `duration_ms` is strictly faster than the 10th-ranked score.
   - If qualified, the Victory modal displays their official time and rank and prompts for a player name (1–24 chars, trimmed, plain text) to record on the leaderboard.
   - If not qualified, the Victory modal displays their official time, shows how far off Top 10 they were, and offers replay / switch scene (and the backend rejects score submission for non-qualifying sessions).

3. **Coordinate Normalization & Hitbox Tolerance *(Agent Call)*:**
   - The scene `<img>` renders at full container width with `height: auto; display: block;` inside a zero-padding relative wrapper so `img.getBoundingClientRect()` maps 1:1 to image pixels at any viewport size (desktop, tablet, mobile).
   - Click coordinates normalize via:
     `x = clamp((clientX - rect.left) / rect.width, 0, 1)`
     `y = clamp((clientY - rect.top) / rect.height, 0, 1)`
   - The targeting reticle renders centered on `(x * 100%, y * 100%)` with a responsive percentage-based visual radius (e.g., ~4.5% of image width, min 36px for touch ergonomics).
   - Server-side hit validation checks whether `(x, y)` falls inside the character's verified normalized bounding box expanded by a forgiving grace margin (`±0.015` normalized units, roughly matching the reticle halo), ensuring accurate clicks on both small and large screens feel fair without allowing careless misses.

4. **Visual & Interaction Design *(Agent Call)*:**
   - Warm illustrated-atlas aesthetic (paper/parchment accents, crisp dark ink typography, bold coral/teal game badges, clean contrast — distinctive and readable without distracting from the busy scenes).
   - **Routes:**
     - `/` — Home / Scene Gallery: hero banner, 3 scene cards (preview thumbnail, difficulty badge, target count, fastest recorded time, Play button, Leaderboard link).
     - `/play/:sceneSlug` — Active Game Board: sticky top HUD (back to scenes, scene title, target portrait pills that animate & check off when found, live ticking timer synced to server start, restart button), interactive scene canvas with targeting reticle + edge-clamped character dropdown, permanent hit pins with character name tooltip, non-blocking hit/miss toast notifications, and Victory / High Score modal.
     - `/leaderboard` (and `/leaderboard/:sceneSlug`) — Tabbed Top 10 leaderboard across all 3 scenes.
   - **Keyboard & Accessibility:** `Escape` dismisses the targeting box; dropdown options are focusable buttons; toast messages announce via `aria-live="polite"`; hit pins include accessible labels.

5. **Database Schema & Storage Modes *(Agent Call)*:**
   - **Tables (5):**
     - `scenes (id, slug UNIQUE, title, subtitle, difficulty, image_url, width, height, sort_order)`
     - `characters (id, scene_id FK, slug, name, description, avatar_url, x_norm, y_norm, min_x, max_x, min_y, max_y)`
     - `game_sessions (id TEXT PK, scene_id FK, started_at BIGINT, finished_at BIGINT, duration_ms INTEGER, score_submitted BOOLEAN DEFAULT FALSE)`
     - `session_finds (session_id FK, character_id FK, found_at BIGINT, PRIMARY KEY (session_id, character_id))`
     - `scores (id, scene_id FK, session_id TEXT UNIQUE FK, player_name TEXT, duration_ms INTEGER, created_at BIGINT)`
   - **Storage Adapters (`server/db/`):**
     - **Postgres (`pg`)** whenever `DATABASE_URL` or `POSTGRES_URL` is present (production Vercel + Neon). Automatically initializes schema and idempotently upserts scene/character metadata on first cold start (with a connection-pooled promise guard so concurrent cold-start requests wait cleanly).
     - **SQLite (`node:sqlite`, dynamically imported)** locally (`data/waldo.sqlite` in dev, `:memory:` in tests).
     - **Missing DB Guard on Vercel:** If running on Vercel (`process.env.VERCEL`) without `DATABASE_URL` or `POSTGRES_URL`, returns HTTP `503` with an actionable error message instructing the owner to attach Neon Postgres in the Vercel project — preventing silent mid-round 404s across containers.

6. **REST API Contract & Serverless Topology *(Agent Call)*:**
   - **Single Catch-All Serverless Router (`api/index.js`):** All `/api/*` routes flow through a single Vercel serverless handler (`vercel.json` rewrites `/api/(.*)` → `/api/index.js` and everything else → `/index.html`). Local development (`server/devServer.js` on `http://localhost:3001`, proxied by Vite) mounts the exact same router module, guaranteeing 1:1 routing parity and avoiding cold-start sprawl across multiple lambdas.
   - `GET /api/health` → `{ status: "ok", db: "postgres" | "sqlite" }`
   - `GET /api/scenes` → `{ scenes: [{ id, slug, title, subtitle, difficulty, imageUrl, width, height, targetCount, bestTimeMs, characters: [{ id, slug, name, description, avatarUrl }] }] }` *(strictly no coordinates)*
   - `GET /api/scenes/:slug/leaderboard` → `{ sceneSlug, scores: [{ id, rank, playerName, durationMs, createdAt }] }`
   - `POST /api/games` with `{ sceneSlug }` → `201 { sessionId, scene: { ...without coordinates }, startedAt, foundCharacters: [] }`
   - `POST /api/games/:sessionId/guess` with `{ characterId, x, y }` →
     - Miss (`200`): `{ correct: false, message }`
     - Hit (`200`): `{ correct: true, message, foundCharacter: { id, slug, name, x, y }, foundCount, totalCount, completed, durationMs, qualifiesForLeaderboard, projectedRank, cutoffDurationMs }`
   - `POST /api/games/:sessionId/score` with `{ playerName }` → `201 { score: { id, playerName, durationMs, rank, createdAt }, leaderboard: [...] }` (rejects `400/409` if incomplete, already submitted, invalid name, or doesn't qualify for Top 10).
   - **Local Dev Startup:** A single `npm run dev` command launches both `server/devServer.js` (port 3001) and Vite (port 5173) together.

---

## 6. What's Left to the Builder

- Exact CSS visual styling, typography choices, animations, and responsive layout refinements.
- Exact image generation prompts and iterative artwork refinement until all 3–4 targets per scene are clearly distinguishable, genuinely fun to search for, and pixel-verified.
- Internal component decomposition, custom hooks (e.g., `useGameSession`, `useTargetingBox`), and utility module layout.
- Exact edge-clamping geometry calculations for the targeting dropdown near image boundaries.
- Vercel routing (`vercel.json`) so `/api/*` resolves to serverless functions while client routes (`/play/*`, `/leaderboard/*`) rewrite to `/index.html`.
- Exact Vitest test cases covering coordinate normalization, targeting box lifecycle, hit/miss/victory flows, API validation, anti-cheat guarantees (client time ignored, duplicate submission rejected, coordinate leakage prevented), and leaderboard ranking.
