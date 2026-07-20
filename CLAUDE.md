# HelpDesk

An AI-powered system that turns support emails into tickets and helps agents answer them faster.

## Table of Contents

- [Overview](#-overview)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Authentication](#-authentication)
- [Database](#-database)
- [API](#-api)
- [Development](#-development)
- [Deployment](#-deployment)
- [Future Features](#-future-features)

**Conventions**
- [Data Fetching](#data-fetching)
- [Forms](#forms)
- [Roles](#roles)
- [Shared Enums](#shared-enums)
- [Validation](#validation)
- [Error Handling](#error-handling)
- [Security](#security)
- [Shared Schemas](#shared-schemas)
- [Testing](#testing)
- [Documentation](#documentation)
- [Tools](#tools)

---

## 📖 Overview

### 🧩 Problem

- Support teams get hundreds of emails every day.
- Agents read, sort, and reply to each one by hand.
- This is slow.
- Replies often feel generic instead of personal.
- Agents spend time on simple questions instead of hard ones.

### 💡 Solution

HelpDesk turns every support email into a **ticket**, then uses AI to help agents handle it:

- AI reads the ticket and sorts it into a category.
- AI writes a short summary, so agents don't have to read the whole email.
- AI drafts a suggested reply using a knowledge base.
- The agent reviews the draft, edits if needed, and sends it.

Result: faster replies, less repetitive work, more time for hard problems.

### 👥 User Roles

- **Admin**
  - Manages agent accounts.
  - Can see and do everything an agent can.
- **Agent**
  - Handles tickets and replies to customers.
  - Cannot manage other users.
- **Customer**
  - Never logs in.
  - Just sends an email — the system turns it into a ticket automatically.

### ✨ Main Features

- Receive support emails and turn them into tickets
- AI classification (sorts each ticket into a category)
- AI summaries (short version of a long email)
- AI-suggested replies (using a knowledge base)
- Ticket list with filtering and sorting
- Ticket detail view
- Dashboard to see and manage all tickets
- User management (admin only)

> ⚠️ Not all of these are built yet. See [Future Features](#-future-features) for what's still planned.

### 🔄 User Flow

```
Customer Email
      ↓
Ticket Created
      ↓
AI Classification
      ↓
AI Summary
      ↓
Suggested Reply
      ↓
Agent Review
      ↓
Customer Response
```

---

## 🛠️ Tech Stack

**Frontend**
- Vite + React 19 + TypeScript
- Tailwind CSS v4 + shadcn/ui
- react-hook-form + zod (form validation)
- react-router-dom (routing)
- axios + TanStack Query (data fetching)
- TanStack Table (table rendering/sorting)

**Backend**
- Express 5 + TypeScript
- Runs with Bun (`bun --watch`)
- zod (request body validation) — schemas shared with the frontend via the **core** package

**Shared**
- `core` — a Bun workspace package holding code (zod schemas) used by both `client` and `server`

**Database**
- PostgreSQL + Prisma ORM
- pgvector, for storing knowledge-base embeddings — *planned*

**Authentication**
- better-auth, with sessions stored in the database

**AI**
- Anthropic Claude API — for classification, summaries, and suggested replies — *planned*

**Background Jobs**
- pg-boss or BullMQ, for processing emails and AI tasks in the background — *planned*

**Deployment**
- Vercel (frontend) + Neon or Supabase (Postgres) — *planned, not yet set up*

---

## 📁 Project Structure

```
HelpDesk/
├── client/      Frontend app (React)
├── server/      Backend API (Express)
│   └── prisma/  Database schema and migrations
├── core/        Shared code (zod schemas) used by both client and server
├── e2e/         End-to-end tests (Playwright)
```

| Path | Purpose |
|---|---|
| `client/` | Everything the user sees: pages, components, forms. |
| `server/` | The API, authentication logic, and database access. |
| `server/prisma/` | The database schema, migrations, and seed script. |
| `core/` | A workspace package (`workspace:*`) for code shared between `client` and `server`, currently zod validation schemas. Ships raw TypeScript (no build step) — `client`/`server` import it directly, e.g. `import { createUserSchema } from "core"`. |
| `e2e/` | Automated browser tests that check real user flows (login, routes, etc.). |
| `client/src/**/*.test.tsx` | Component tests (Vitest + React Testing Library), sit next to the component they test. |

---

## 🔐 Authentication

**How login works**
- A user enters their email and password.
- The server checks it and creates a session stored in the database.
- The browser holds a session cookie that keeps the user logged in.

**How registration works**
- Anyone can sign up at `/register` — sign-up is open to the public.
- Every new account is created as an **agent**. No one can sign up as an admin.
- The very first admin account is created separately, by the team setting up the project (a seed script), not through the sign-up form.

**Admin vs. Agent**
- Admins can manage user accounts. Agents cannot.
- Some pages (like the Users page) are only visible and reachable by admins — agents are redirected away if they try.

---

## 🗄️ Database

**Built today**

- **User** — an account (admin or agent), with name, email, and role
- **Session** — keeps a user logged in
- **Account** — stores login credentials (e.g. hashed password)
- **Verification** — used internally by the auth system (e.g. email verification tokens)

**Planned, not built yet**

- **Ticket** — a support request, with a status (open / resolved / closed) and a category (general question / technical question / refund request)
- **Knowledge Base** — reference articles/answers the AI uses to write suggested replies

---

## 🔌 API

| Endpoint | Purpose |
|---|---|
| `POST /api/auth/sign-up/email` | Register a new account |
| `POST /api/auth/sign-in/email` | Log in |
| `POST /api/auth/sign-out` | Log out |
| `GET /api/auth/get-session` | Get the current logged-in user |
| `GET /api/health` | Server health check |
| `GET /api/health/db` | Database health check |

> Ticket and AI endpoints don't exist yet — they're part of the planned work.

---

## 💻 Development

```bash
bun run dev             # run frontend + backend together
bun run build            # build both for production

cd server && bun run db:migrate   # run database migrations
cd server && bun run db:seed      # create the first admin account
cd server && bun run db:studio    # open a database viewer

bun run test:e2e          # run end-to-end tests

cd client && bun run test             # run component tests once
cd client && bun run test:component   # run component tests in watch mode (use while writing tests)
```

---

## 🚀 Deployment

- **Frontend** → Vercel
- **Database** → Neon or Supabase (PostgreSQL)

Not yet configured — this is the plan for when the project is ready to go live.

---

## 🔮 Future Features

- Ticket creation, listing, filtering, and sorting
- AI classification, summaries, and suggested replies
- Knowledge base with vector search (pgvector)
- Inbound email webhook (turn real emails into tickets)
- Outbound email sending (replies go back to the customer)
- Background job queue for AI/email processing
- Dashboard with ticket stats (open/resolved/closed, by category)
- Admin UI for creating and managing agent accounts
- Production deployment (Vercel + Neon/Supabase)

---

## Data Fetching

- Use axios + TanStack Query (`useQuery` / `useMutation`) for all API calls.
- Don't use raw `fetch` or hand-roll fetching with `useEffect`/`useState`.
- Reference: `UsersTable.tsx`

---

## Forms

- Use `react-hook-form` + `zod`: `useForm({ resolver: zodResolver(schema) })`.
- Don't validate manually with a separate `useState` per field.
- Reference: `UserForm.tsx`, `RegisterPage.tsx`

---

## Roles

- **Client** — use the `Role` enum from `core`: `import { Role } from "core"`.
- **Server** — use the generated `Role` enum: `import { Role } from "../generated/prisma/client"`.
- Don't hardcode a string like `"admin"`/`"agent"`, and don't declare a fresh `"admin" | "agent"` union type.
- Applies everywhere a role is referenced: props/types, `role === ...` checks, `<option>` values, test fixtures.
- Both enums use the same string values, so they serialize identically across the client/server boundary — Prisma's version is a const object though, not a TS `enum`.
- Reference: `UserForm.tsx`, `UsersTable.tsx`, `RoleBadge.tsx`, `NavBar.tsx`, `RequireAuth.tsx`, `App.tsx`, `auth-client.ts`, `server/src/routes/users.ts`

---

## Shared Enums

- Other values shared between client and server (e.g. `TicketCategory`) are real TS `enum`s in `core/src/schemas/*.ts`, not const objects.
- **Exception:** `TicketStatus` is a plain union type (`"open" | "resolved" | "closed"`), not an enum — nothing needs to iterate over it at runtime.
- Import it as `type TicketStatus` and use the raw strings directly — no `TicketStatus.open`.
- Reference: `TicketsTable.tsx`

---

## Validation

- Validate request bodies with the shared `validateBody(schema, req.body, res)` helper (`server/src/lib/validateBody.ts`) — call it as `const data = validateBody(schema, req.body, res); if (!data) return;`.
- Don't call `schema.safeParse(req.body)` by hand in each route.
- Reference: `server/src/routes/users.ts`, `server/src/routes/webhooks.ts`
- Validate the `:id` route param on ticket routes with `parseTicketId(req.params.id, res)` (`server/src/lib/parseTicketId.ts`) — call it as `const id = parseTicketId(req.params.id, res); if (!id) return;`. It checks the id is a well-formed CUID (via the shared `ticketIdSchema` in `core`) and responds `400` itself if not, before any DB lookup.
- Reference: `server/src/routes/tickets.ts`

---

## Error Handling

- Let async route handlers throw — don't wrap them in `try/catch` just to return a JSON error.
- Express 5 auto-forwards rejected promises to `server/src/middleware/errorHandler.ts` (registered last, via `app.use(errorHandler)`).
- On the client, render error/failure text with the shared `<ErrorMessage>` component (`client/src/components/ErrorMessage.tsx`) instead of hand-rolling `<Alert variant="destructive"><AlertDescription>...</AlertDescription></Alert>`. Pass `icon` to show the leading `AlertCircleIcon` (used for page/query-level errors) and `className` for spacing.
- Reference: `LoginPage.tsx`, `RegisterPage.tsx`, `UserForm.tsx`, `DeleteUserDialog.tsx`, `TicketsTable.tsx`, `TicketDetailPage.tsx`

---

## Security

- New accounts can never self-promote to admin — enforced server-side, not just hidden in the UI.
- Login form autofill is disabled on purpose. Don't re-enable it without checking with the team first.
- The auth API must be wired up before the app reads the request body, or login breaks.
- Rate limiting is on in production, off locally — matches the auth library's own default, made explicit on purpose.

---

## Shared Schemas

- A zod schema validated on both client and server belongs once in `core` — never duplicated.
- Define in `core/src/schemas/<name>.ts`, export from `core/src/index.ts`, import the same way on both sides: `import { createUserSchema } from "core"`.
- Client passes it straight to `zodResolver(...)`; server calls `.safeParse(...)` on it directly.
- Export the inferred type alongside the schema instead of re-declaring it: `export type CreateUserInput = z.infer<typeof createUserSchema>`.
- No build step — `core` ships raw `.ts` source, so edits apply immediately on both sides.

---

## Testing

- Prefer component tests for most UI behavior; reserve e2e for full browser flows (login/session, role-based routing, multi-page flows).
- Framework: Vitest + React Testing Library.
- Mock axios with `vi.mock("axios")`.
- Use `renderWithQuery()` (`client/src/test/renderWithQuery.tsx`) for components that use TanStack Query.
- Place tests beside the component, e.g. `UserPage.tsx` → `UserPage.test.tsx`.
- Use the **e2e-test-writer** subagent for anything under `e2e/` — don't hand-write Playwright specs.
- **e2e tests must not duplicate unit-test coverage.** If a behavior is already verified by a component test (mocked axios, isolated render), it doesn't get an e2e test too. An e2e spec should only cover what a component test structurally can't: a change actually persisting through a real backend + database round-trip, a real logged-in session, real navigation across routes/pages, or the full page assembling correctly end-to-end. Before adding an e2e case, check whether the equivalent `*.test.tsx` already proves it — if so, skip it.

**Server (backend logic)**
- Framework: Bun's built-in test runner (`bun:test`) — no extra install needed since the server already runs on Bun.
- Run with `cd server && bun test`.
- Place tests beside the file they cover, e.g. `tickets.ts` → `tickets.<thing>.test.ts`.
- Don't call real external services (Gemini, the database, etc.) in these tests. Mock them with `mock.module(...)` — e.g. mocking `"ai"`'s `generateText` in `tickets.polishReply.test.ts` so no real AI call happens.
- These are for pure logic that doesn't need a real HTTP request or database (string formatting, small helper functions, etc.). Anything that needs a real logged-in session, a real DB round-trip, or a real route call is an e2e concern, not a unit test.
- Reference: `server/src/routes/tickets.polishReply.test.ts`

---

## Documentation

- Code is the source of truth — if a doc (like `tech-stack.md`) disagrees with the code, trust the code.
- Product scope → `project-scope.md`
- Roadmap / build phases → `implementation-plan.md`

---

## Tools

- Use **context7** for current library docs (React, Express, Prisma, better-auth, shadcn/ui) instead of relying on memory.
