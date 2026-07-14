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
- Email + password, **self-service sign-up enabled** (`disableSignUp: false`) — public registration at `/register` (`client/src/pages/RegisterPage.tsx`), calls `signUp.email({ name, email, password })`. The seed admin (`server/prisma/seed.ts`, reads `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD`, creates via Prisma + `better-auth/crypto`'s `hashPassword`) still exists as the initial admin bootstrap
- `User`/`Session`/`Account` Prisma models; `role` is a required additional field (`admin` | `agent` enum), defaults to `agent` (`schema.prisma`) and is set at creation only — `input: false` means it can't be set through the auth API, so self-registered users can never grant themselves `admin`
- Server mounts the handler at `app.all("/api/auth/*splat", toNodeHandler(auth))` **before** `express.json()` — better-auth needs the raw request, so that ordering must not change
- `trustedOrigins` comes from the `CLIENT_URL` env var; Vite proxies `/api/*` to `http://localhost:3001` in dev (`client/vite.config.ts`)
- Client: `authClient` (`client/src/lib/auth-client.ts`) uses the `inferAdditionalFields` plugin to type the `role` field; exports `useSession`, `signIn`, `signOut`
- `RequireAuth` (`client/src/components/RequireAuth.tsx`) wraps protected routes — redirects to `/login` when `useSession()` has no session; `LoginPage` calls `authClient.getSession()` right after `signIn.email()` to prime the session cache before navigating away, avoiding a stale "no session" read
- Login form fields intentionally disable browser autofill (`autoComplete="off"` / `"new-password"`) — deliberate, not an oversight; don't revert without checking with the user first
- `rateLimit.enabled` in `server/src/auth.ts` is explicitly `NODE_ENV === "production"` — this mirrors better-auth's own default (on in prod, off in dev), made explicit for consistency with `useSecureCookies`. Not new protection; extend this block (not separate middleware) for custom `window`/`max`/`customRules`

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
├── e2e/        # Playwright tests (empty — config only, no specs written yet)
├── playwright.config.ts  # root — e2e config, isolated ports/DB (see Testing)
├── package.json  # root — bun workspaces, runs both together
```

## Testing

**E2E (Playwright)** — installed, configured, no tests written yet
- Runs against dedicated ports/DB, isolated from the normal dev server — see `.claude/agents/e2e-test-writer.md` for full environment details and conventions
- **Always use the `e2e-test-writer` subagent to write or extend specs under `e2e/**`** — don't write Playwright specs directly; it knows the seeded-credential/env-file setup, selector conventions, and what it must not touch
- `bun run test:e2e` to run (see Commands)

## Commands

- `bun run dev` — run client + server together
- `bun run build` — build both
- `cd client && bun run lint` — lint the client
- `cd server && bun run db:migrate` — run Prisma migrations
- `cd server && bun run db:seed` — seed the admin user
- `cd server && bun run db:studio` — open Prisma Studio
- `bun run test:e2e` — run Playwright e2e tests (boots isolated server/client, preps `helpdesk_test` DB)
- `bun run test:e2e:ui` — same, in Playwright's UI mode
- `bun run test:e2e:install` — install the Chromium browser Playwright needs
- `cd server && bun run db:test:setup` — create/migrate/seed the e2e DB manually (normally run automatically by `test:e2e`)

## Deployment


- Target: Vercel (frontend) + Neon/Supabase (Postgres) — planned, not yet configured

## Key Conventions

- Code is the source of truth — if `tech-stack.md` disagrees with the code, trust the code
- Use **context7** MCP to pull current docs before coding against any library (React, Express, Prisma, better-auth, shadcn/ui, etc.) — don't rely on memory for API syntax
