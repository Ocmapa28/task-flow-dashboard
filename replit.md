# FocusFlow v4.0

## Overview

pnpm workspace monorepo. FocusFlow is a productivity web app for student-entrepreneurs with an Express + SQLite backend and plain HTML/CSS/JS frontend.

## Stack

- **Monorepo**: pnpm workspaces
- **Backend**: Express 5 + better-sqlite3 (SQLite), TypeScript, esbuild
- **Frontend**: Plain HTML/CSS/JS, Tailwind CDN, Chart.js CDN, html2canvas CDN
- **AI**: Anthropic Claude (`claude-sonnet-4-6`) via `@anthropic-ai/sdk`
- **Auth**: Token-based (Bearer token in `localStorage` as `ff_token`)
- **Currency**: ₹ throughout

## Artifacts

| Artifact | Path | Description |
|---|---|---|
| `artifacts/api-server` | `/api` | Express 5 REST API, port from `$PORT` |
| `artifacts/focusflow` | `/` | Vite SPA (plain HTML/JS) |

## Features (v4.0)

- **Landing Page** — Hero + feature cards, shown to logged-out users
- **Dashboard** — Today summary, recent tasks, habits, Share My Week card
- **Tasks** — Priorities (High/Medium/Low), due dates, tags, weekly day assignment
- **Pomodoro Timer** — 25/5 min, session count, focus streak
- **Expenses** — Income/expense tracker, charts in ₹
- **Weekly Planner** — Tasks assigned to Mon–Sun grid
- **Goals** — Progress tracking with unit + deadline
- **Analytics** — Tasks chart, tag doughnut, 30-day expense line, **Mood Trend chart**
- **Habits** — Daily logging, 7-day heatmap, streak count
- **Kanban** — Business board (Idea → In Progress → Launched), drag-and-drop
- **Ideas** — Idea vault
- **Daily Journal** — Today's entry, mood picker (5 emojis), 7-day timeline
- **Profile** — Stats, name edit, **Achievement Badges grid (10 badges)**
- **AI Coach** — Claude-powered chat with full history, command parser (creates tasks/goals by chat), **Morning Briefing** (auto on first daily open)
- **Share Stats Card** — html2canvas PNG download + clipboard copy of weekly stats
- **PWA** — `manifest.json` + `sw.js` service worker

## Database (SQLite — `focusflow.db`)

Tables: `users`, `tasks`, `expenses`, `ideas`, `goals`, `habits`, `habit_logs`, `kanban_cards`, `badges`, `journal`

## Badge Keys

`first_task`, `task_10`, `task_50`, `habit_7`, `habit_30`, `focus_5`, `saver_500`, `goal_first`, `goal_5`, `journal_7`

## Key Files

- `artifacts/api-server/src/lib/db.ts` — DB schema + migrations
- `artifacts/api-server/src/routes/` — All route handlers
- `artifacts/focusflow/index.html` — Full SPA markup (landing + all sections)
- `artifacts/focusflow/src/app.js` — All frontend logic (~1100 lines)
- `artifacts/focusflow/public/manifest.json` — PWA manifest
- `artifacts/focusflow/public/sw.js` — Service worker

## Auth Flow

1. POST `/api/auth/signup` or `/api/auth/login` → returns `{ user, token }`
2. Store token in `localStorage` as `ff_token`
3. All API calls send `Authorization: Bearer <token>` header
4. `requireAuth` middleware validates token from in-memory `tokenStore`

## Dev Commands

- API server: `pnpm --filter @workspace/api-server run dev`
- Frontend: `pnpm --filter @workspace/focusflow run dev`
