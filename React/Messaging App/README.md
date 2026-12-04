# Relay — Full-Stack Messaging App

A full-showcase messaging web application built for [The Odin Project — Messaging App](https://www.theodinproject.com/lessons/react-new-messaging-app), pairing a **Rails 7.2 REST API** (`server/`) with a **Vite + React 19** frontend (`client/`).

## Features

- **JWT Authorization & Demo Accounts**: Sign up, log in with email or username, restore sessions automatically, sign out (marking presence offline), or jump in with one-click seeded demo accounts (`maya`, `liam`, `sofia`).
- **Direct Messaging (1-on-1 DMs)**: Start deduplicated direct chats with any user, track unread counts & read receipts, delete your own messages, and stay synced via lightweight visibility-aware REST polling + manual refresh.
- **Group Chats**: Create named group conversations with descriptions and multiple members, rename/edit groups, add new members, leave groups (with automatic admin handoff), and view system activity events.
- **Image Sharing & Lightbox**: Attach PNG/JPEG/GIF/WebP images via file picker, drag-and-drop, or clipboard paste with instant previews, Active Storage backend validation/proxy serving, a Shared Media gallery in the info drawer, and a full-screen download lightbox.
- **Friends List & Live Presence**: Send, accept, decline, cancel, and remove friendships; browse a searchable People directory with `All` / `Online` / `Friends` filters; see live presence dots (`Online`, `Away`, `Do not disturb`, `Offline`) powered by 30-second heartbeats and request-activity timestamps.
- **Customizable User Profile**: Edit display name, `@username`, custom status message (with quick presets), bio, presence visibility (`Online` / `Away` / `Busy` / `Appear offline`), avatar accent color, and custom uploaded avatar photos — plus a persistent Light/Dark mode toggle.

## Project Structure

```text
Messaging App/
├── server/                     # Rails 7.2 API-only backend
│   ├── app/
│   │   ├── controllers/api/v1/ # Auth, Profile, Presence, Users, Friendships, Conversations, Messages
│   │   ├── models/             # User, Friendship, Conversation, ConversationParticipant, Message
│   │   ├── serializers/        # ApiSerializers (clean JSON payloads + Active Storage proxy paths)
│   │   └── services/           # JsonWebToken (HS256)
│   ├── db/
│   │   ├── migrate/            # Users, Friendships, Conversations, Participants, Messages, Active Storage
│   │   └── seeds.rb            # 5 seeded users, friendships, DMs, group chat, and sample PNG images
│   └── test/                   # Minitest model & integration specs
├── client/                     # Vite + React 19 SPA
│   ├── src/
│   │   ├── api/                # REST API client + FormData & asset URL resolver
│   │   ├── components/         # NavRail, ChatSidebar, FriendsPanel, PeoplePanel, ChatThread, Composer, InfoDrawer, Modals, Lightbox
│   │   ├── context/            # AuthContext (session + presence heartbeat), ThemeContext
│   │   ├── pages/              # AuthPage, WorkspacePage
│   │   ├── styles/             # Modular CSS with warm light & dark design tokens
│   │   └── __tests__/          # Vitest + React Testing Library suite
│   ├── vercel.json             # SPA rewrite config for Vercel
│   └── vite.config.js          # Dev proxy (/api & /rails -> Rails 3000) + Vitest setup
└── render.yaml                 # Render Blueprint for Rails API + PostgreSQL
```

## Local Setup & Running

### 1. Start the Rails API (`server/`)

```powershell
cd "server"
bundle install
ruby bin/rails db:migrate
ruby bin/rails db:seed
ruby bin/rails server -p 3000
```

### 2. Start the React Client (`client/`)

In a second terminal:

```powershell
cd "client"
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` and `/rails/*` to `http://127.0.0.1:3000`.

### Seeded Demo Accounts (password: `password123`)

| Name | Username | Email |
| --- | --- | --- |
| Maya Lin | `maya` | `maya@relay.app` |
| Liam Patel | `liam` | `liam@relay.app` |
| Sofia Chen | `sofia` | `sofia@relay.app` |
| Noah Brooks | `noah` | `noah@relay.app` |
| Priya Nair | `priya` | `priya@relay.app` |

Tip: Sign in as `maya` in one browser window and `liam` in an incognito window to test two-way messaging, image uploads, presence indicators, and friend requests live!

## Running Tests & Checks

```powershell
# Rails backend tests (models + full API integration tests)
cd server
ruby bin/rails test

# React frontend tests, linter, and production build
cd client
npm test
npm run lint
npm run build
```

## Deploying to the Web

1. **Backend (Render)**:
   - Connect this repository on [Render](https://render.com) using `render.yaml` (or create a Web Service rooted at `server/` with a free PostgreSQL database).
   - Set `CORS_ORIGINS` to your deployed frontend URL (e.g. `https://your-relay-app.vercel.app`).
   - *(Optional)* For persistent image storage across ephemeral restarts, configure an S3-compatible bucket in `server/config/storage.yml` and set `ACTIVE_STORAGE_SERVICE=amazon`.
2. **Frontend (Vercel)**:
   - Deploy `client/` to Vercel (`vercel --prod` from `client/`).
   - Set `VITE_API_BASE_URL` in Vercel environment variables to your Render API URL (e.g. `https://relay-messaging-api.onrender.com`).
