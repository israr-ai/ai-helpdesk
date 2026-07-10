# HelpDesk — AI-Powered Ticket Management System

AI-powered system to receive, classify, and respond to support tickets.

## Project Overview

- Support emails come in and become tickets
- AI classifies tickets, writes summaries, and suggests replies (using a knowledge base)
- Agents/admins manage tickets from a dashboard
- Full scope: `project-scope.md` · Build phases: `implementation-plan.md`

## Tech Stack

**Frontend**
- Vite + React 19 + TypeScript
- Tailwind + shadcn/ui (planned, not yet installed)

**Backend**
- Express 5 + TypeScript, run with Bun (`bun --watch`)

**Database**
- PostgreSQL + Prisma ORM (planned)
- `pgvector` for knowledge-base embeddings (planned)

**AI**
- Anthropic Claude API — classification, summaries, suggested replies (planned)

**Auth**
- Auth.js with database sessions (planned)

**Background Jobs**
- pg-boss or BullMQ for async email/AI processing (planned)

> Note: only Frontend and Backend exist in code today. Everything else is planned — check the code, not this file, for what's actually built.

## Project Structure

```
HelpDesk/
├── client/     # Vite + React frontend
├── server/     # Express backend (bun --watch src/index.ts)
├── package.json  # root — bun workspaces, runs both together
```

## Commands

- `bun run dev` — run client + server together
- `bun run build` — build both
- `cd client && bun run lint` — lint the client

## Deployment

- Target: Vercel (frontend) + Neon/Supabase (Postgres) — planned, not yet configured

## Key Conventions

- Code is the source of truth — if `tech-stack.md` disagrees with the code, trust the code
- Use **context7** MCP to pull current docs before coding against any library (React, Express, Prisma, Auth.js, etc.) — don't rely on memory for API syntax
