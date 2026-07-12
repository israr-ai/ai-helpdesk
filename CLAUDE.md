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
- Tailwind v4 + shadcn/ui (installed — `client/components.json`, style `base-nova`, base color `neutral`)
- react-hook-form + zod for form validation
- react-router-dom for routing

**Backend**
- Express 5 + TypeScript, run with Bun (`bun --watch`)

**Database**
- PostgreSQL + Prisma ORM (installed — `server/prisma/schema.prisma`, `@prisma/adapter-pg`)
- `pgvector` for knowledge-base embeddings (planned)

**AI**
- Anthropic Claude API — classification, summaries, suggested replies (planned)

**Auth**
- better-auth with database sessions (installed — `server/src/auth.ts`, `client/src/lib/auth-client.ts`)
- Email + password only, **sign-up disabled** (`disableSignUp: true`) — no self-service registration. Users are provisioned directly in the DB; see `server/prisma/seed.ts` (reads `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD` from env, creates one admin via Prisma + `better-auth/crypto`'s `hashPassword`)
- `User`/`Session`/`Account` Prisma models; `role` is a required additional field (`admin` | `agent` enum) set at creation only — `input: false` means it can't be set through the auth API
- Server mounts the handler at `app.all("/api/auth/*splat", toNodeHandler(auth))` **before** `express.json()` — better-auth needs the raw request, so that ordering must not change
- `trustedOrigins` comes from the `CLIENT_URL` env var; Vite proxies `/api/*` to `http://localhost:3001` in dev (`client/vite.config.ts`)
- Client: `authClient` (`client/src/lib/auth-client.ts`) uses the `inferAdditionalFields` plugin to type the `role` field; exports `useSession`, `signIn`, `signOut`
- `RequireAuth` (`client/src/components/RequireAuth.tsx`) wraps protected routes — redirects to `/login` when `useSession()` has no session; `LoginPage` calls `authClient.getSession()` right after `signIn.email()` to prime the session cache before navigating away, avoiding a stale "no session" read
- Login form fields intentionally disable browser autofill (`autoComplete="off"` / `"new-password"`) — deliberate, not an oversight; don't revert without checking with the user first

**Route Protection**
- `RequireAuth` (`client/src/components/RequireAuth.tsx`) takes an optional `roles?: Array<"admin" | "agent">` prop to gate a route by role — redirects to `/` if the session's role isn't in the list (redirects to `/login` if there's no session at all). Example: `/user` in `App.tsx` uses `<RequireAuth roles={["admin"]}>`
- `NavBar.tsx` conditionally shows admin-only links (e.g. "Users") based on `session.user.role === "admin"`

**Background Jobs**
- pg-boss or BullMQ for async email/AI processing (planned)

> Note: AI, background jobs, and pgvector are still planned — check the code, not this file, for what's actually built.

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
- `cd server && bun run db:migrate` — run Prisma migrations
- `cd server && bun run db:seed` — seed the admin user
- `cd server && bun run db:studio` — open Prisma Studio

## Deployment

- Target: Vercel (frontend) + Neon/Supabase (Postgres) — planned, not yet configured

## Key Conventions

- Code is the source of truth — if `tech-stack.md` disagrees with the code, trust the code
- Use **context7** MCP to pull current docs before coding against any library (React, Express, Prisma, better-auth, shadcn/ui, etc.) — don't rely on memory for API syntax
