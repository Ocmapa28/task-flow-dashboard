# FocusFlow v5.0

## Overview

pnpm workspace monorepo. FocusFlow is a productivity web app for student-entrepreneurs with an Express + SQLite backend and plain HTML/CSS/JS frontend.

## Stack

- **Monorepo**: pnpm workspaces
- **Backend**: Express 5 + better-sqlite3 (SQLite), TypeScript, esbuild
- **Frontend**: Plain HTML/CSS/JS, Tailwind CDN, Chart.js CDN, html2canvas CDN
- **AI**: Anthropic Claude (`claude-sonnet-4-6`) via `@anthropic-ai/sdk`
- **Auth**: Token-based (Bearer token in `localStorage` as `ff_token`)
- **Payments**: Razorpay (create-order / verify / webhook)
- **Email**: Nodemailer + node-cron (weekly digest every Monday 9 AM)
- **Currency**: ₹ throughout

## Artifacts

| Artifact | Path | Description |
|---|---|---|
| `artifacts/api-server` | `/api` | Express 5 REST API, port from `$PORT` |
| `artifacts/focusflow` | `/` | Vite SPA (plain HTML/JS) |

## Features

### v4.0 (carried forward)
- **Landing Page** — Hero + feature cards, shown to logged-out users
- **Dashboard** — Today summary, recent tasks, habits, Share My Week card
- **Tasks** — Priorities (High/Medium/Low), due dates, tags, weekly day assignment
- **Pomodoro Timer** — 25/5 min, session count, focus streak
- **Expenses** — Income/expense tracker, charts in ₹
- **Weekly Planner** — Tasks assigned to Mon–Sun grid
- **Goals** — Progress tracking with unit + deadline
- **Analytics** — Tasks chart, tag doughnut, 30-day expense line, Mood Trend chart
- **Habits** — Daily logging, 7-day heatmap, streak count
- **Kanban** — Business board (Idea → In Progress → Launched), drag-and-drop
- **Ideas** — Idea vault
- **Daily Journal** — Today's entry, mood picker (5 emojis), 7-day timeline
- **Profile** — Stats, name edit, Achievement Badges grid (10 badges)
- **AI Coach** — Claude chat with history, command parser, Morning Briefing
- **Share Stats Card** — html2canvas PNG download + clipboard copy
- **PWA** — `manifest.json` + `sw.js` service worker

### v5.0 (new)
- **Pro Plan** — Razorpay payments (₹99/mo, ₹799/yr), plan gate on PDF export + AI messages
- **AI Rate Limit** — 5 messages/day for free users, unlimited for Pro; 429 triggers upgrade prompt
- **Teams** — Create/join teams by invite code, team dashboard, weekly leaderboard
- **Admin Panel** — Password-gated (hash `#admin`), user stats, signups chart, feature usage, Pro user list
- **Weekly Email** — node-cron fires every Monday 9 AM IST; Nodemailer sends task/habit digest
- **Hindi Toggle** — EN/HI language toggle in header; `translations.js` with `t()`, `setLang()`, `applyTranslations()`
- **Pricing Page** — In-app pricing tab + overlay from landing nav, FAQ accordion

## Database (SQLite — `artifacts/api-server/focusflow.db`)

Tables: `users` (+ `plan` col), `tasks`, `expenses`, `ideas`, `goals`, `habits`, `habit_logs`, `kanban_cards`, `badges`, `journal`, `teams`, `team_members`, `ai_daily_usage`, `focus_sessions`, `page_visits`

## Badge Keys

`first_task`, `task_10`, `task_50`, `habit_7`, `habit_30`, `focus_5`, `saver_500`, `goal_first`, `goal_5`, `journal_7`

## Key Files

- `artifacts/api-server/src/lib/db.ts` — DB schema + migrations
- `artifacts/api-server/src/routes/` — All route handlers (incl. payments, teams, admin, focus)
- `artifacts/api-server/src/jobs/weekly-email.ts` — node-cron weekly digest job
- `artifacts/focusflow/index.html` — Full SPA markup (~1200 lines)
- `artifacts/focusflow/src/app.js` — All frontend logic (~650 lines)
- `artifacts/focusflow/src/translations.js` — EN/HI strings + `t()` / `setLang()` helpers
- `artifacts/focusflow/public/manifest.json` — PWA manifest
- `artifacts/focusflow/public/sw.js` — Service worker

## Auth Flow

1. POST `/api/auth/signup` or `/api/auth/login` → returns `{ user, token }`
2. Store token in `localStorage` as `ff_token`
3. All API calls send `Authorization: Bearer <token>` header
4. `requireAuth` middleware validates token from in-memory `tokenStore`

## Environment Variables Required

| Variable | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | AI Coach (set) |
| `SESSION_SECRET` | Express session (set) |
| `RAZORPAY_KEY_ID` | Razorpay payments (needs setting) |
| `RAZORPAY_KEY_SECRET` | Razorpay payments (needs setting) |
| `ADMIN_PASSWORD` | Admin panel access (needs setting) |
| `SMTP_HOST` | Weekly email (needs setting) |
| `SMTP_PORT` | Weekly email (needs setting) |
| `SMTP_USER` | Weekly email (needs setting) |
| `SMTP_PASS` | Weekly email (needs setting) |
| `SMTP_FROM` | Weekly email sender address (needs setting) |

## Analytics Route Names (exact)

- `GET /api/analytics/tasks-by-day`
- `GET /api/analytics/tasks-by-tag`
- `GET /api/analytics/expenses-30days`
- `GET /api/analytics/mood-trend`

## Dev Commands

- API server: `pnpm --filter @workspace/api-server run dev`
- Frontend: `pnpm --filter @workspace/focusflow run dev`
