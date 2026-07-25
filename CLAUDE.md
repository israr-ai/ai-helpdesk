# HelpDesk

An AI-powered system that turns support emails into tickets and helps agents answer them faster.

## Table of Contents

- [Overview](#-overview)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Authentication](#-authentication)
- [Database](#-database)
- [API](#-api)
- [Implemented Features](#-implemented-features)
- [Development](#-development)
- [Deployment](#-deployment)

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
- [Frontend Design](#frontend-design)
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

- Receive support emails and turn them into tickets ✅
- AI classification (sorts each ticket into a category) ✅
- AI summaries (short version of a long email/reply thread) ✅
- AI auto-resolve using a knowledge base, with human fallback ✅
- AI-polished agent reply drafts ✅
- Ticket list with filtering, searching, sorting, pagination ✅
- Ticket detail view with reply thread ✅
- Ticket assignment (to an agent or the AI agent) ✅
- Dashboard with ticket stats + daily volume chart ✅
- User management (admin only) ✅
- Background job processing for AI tasks ✅
- Contacts directory (everyone who's emailed in, derived from tickets) ✅
- Email activity log (inbound + outbound, one combined timeline) ✅

> See [Implemented Features](#-implemented-features) for how each of these is tested.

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
- Raw SQL functions (`get_ticket_stats()`, `get_daily_ticket_counts()`) for dashboard aggregation — defined in a migration, called via `prisma.$queryRaw`
- pgvector, for storing knowledge-base embeddings — *planned; the knowledge base today is a single static Markdown file (`server/knowledge-base.md`), not a vector-searchable store*

**Authentication**
- better-auth, with sessions stored in the database

**AI**
- **Groq API** (`@ai-sdk/groq` + Vercel `ai` SDK, model `openai/gpt-oss-20b`) — for classification, ticket summaries, auto-resolve, and reply polishing.
- ⚠️ Note: earlier project docs assumed Anthropic Claude — the codebase actually uses Groq. Trust the code (`server/src/routes/tickets.ts`), not old doc text.

**Email delivery**
- **SendGrid Inbound Parse** — turns real inbound email into tickets. Requires the recipient domain's MX record to point at `mx.sendgrid.net` and an Inbound Parse "hostname → destination URL" mapping configured in the SendGrid dashboard (or via its API).
- **SendGrid outbound send** (`@sendgrid/mail`, `server/src/lib/sendEmail.ts`) — every agent reply and every AI auto-resolve reply is emailed back to the customer's real inbox, not just saved in-app. `SENDGRID_FROM_EMAIL` must be an address on a domain-authenticated (SPF/DKIM verified) SendGrid domain, or sends will fail/land in spam. Send failures are logged and swallowed, not thrown — the reply is already saved, so a mail-provider hiccup shouldn't fail the request/job.

**Background Jobs**
- pg-boss (Postgres-backed queue) — processes AI classification and AI auto-resolve out of process so the webhook/API response never blocks on model latency.

**Error Monitoring**
- **Sentry** (`@sentry/node` on the server, `@sentry/react` on the client) — one shared DSN across both. Captures unhandled errors and exceptions in production.
- Disabled in `.env.test` so the e2e/test suite doesn't report noise.

**Deployment**
- Vercel (frontend) + Neon or Supabase (Postgres) — *planned, not yet set up*
- Local development currently exposes the server to SendGrid's Inbound Parse webhook via an **ngrok** tunnel — the public URL changes every time the tunnel restarts, so the SendGrid Inbound Parse destination URL needs updating each time too.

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

- **User** — an account (admin or agent), with name, email, and role. Also holds one special seeded row: a dedicated `AI` agent account (`ai-assistant@helpdesk.internal`, see `server/src/lib/aiAgentUser.ts`) used to attribute AI-authored replies and AI-assigned tickets.
- **Session** — keeps a user logged in
- **Account** — stores login credentials (e.g. hashed password)
- **Verification** — used internally by the auth system (e.g. email verification tokens)
- **Ticket** — a support request: `subject`, `body`, `fromEmail`/`fromName`, `status` (`new` / `processing` / `open` / `resolved` / `closed`), `category` (`general_question` / `technical_question` / `refund_request`, or `null` until classified), `assignedToId`, `resolvedAt`, `resolvedByAi`.
- **TicketReply** — a message in a ticket's reply thread, from either an `agent` or `customer` sender, stored as both plain text (`body`) and sanitized HTML (`bodyHtml`).

**Planned, not built yet**

- **Knowledge Base as a real table** — reference answers the AI uses to auto-resolve tickets currently live in a single static file (`server/knowledge-base.md`), not a database table. A pgvector-backed table with embeddings + semantic search is the planned upgrade for when the knowledge base grows beyond what fits in one prompt.

---

## 🔌 API

- **Auth** (`/api/auth/*`, better-auth) — sign-up, sign-in, sign-out, get-session
- **Users** (`/api/users`, admin-only) — list, create, edit, soft-delete
- **Tickets** (`/api/tickets`, logged-in) — list/filter/sort/paginate, stats + daily stats, assignees, detail, assignee/status/category updates, replies, AI polish, AI summary
- **Contacts** (`/api/contacts`, logged-in) — customer directory, derived from ticket senders, not a separate table
- **Emails** (`/api/emails`, logged-in) — combined inbound/outbound activity log, derived from tickets + replies, not a separate table
- **Webhooks** (`/api/webhooks`, public + shared secret) — `email` (generic JSON) and `sendgrid-inbound` (real inbound email)
- **Health** — `/api/health`, `/api/health/db`

---

## ✅ Implemented Features

1. Ticket creation from email
2. Ticket list
3. Ticket detail, reply thread, assignment
4. AI classification
5. AI auto-resolve
6. AI ticket summary
7. AI reply polishing
8. Background job processing
9. Dashboard stats
10. User management (admin only)
11. Auth + role-based access
12. Outbound email delivery (SendGrid)
13. Contacts directory
14. Email activity log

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
- **Exception:** `TicketStatus` is a plain union type (`"new" | "processing" | "open" | "resolved" | "closed"`, backed by the `TICKET_STATUSES` const array in `core/src/schemas/ticket.ts`), not an enum — nothing needs to iterate over it at runtime.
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

- **Component tests (client):** Vitest + React Testing Library. Mock axios (`vi.mock("axios")`); use `renderWithQuery()` for TanStack Query components. Tests sit beside the component, e.g. `UserPage.tsx` → `UserPage.test.tsx`.
- **Unit tests (server):** Bun's `bun:test` (`cd server && bun test`), tests beside the file, e.g. `tickets.ts` → `tickets.<thing>.test.ts`. For pure logic only (no real HTTP/DB) — never call real external services (Groq, DB), mock with `mock.module(...)` (reference: `tickets.polishReply.test.ts`).
- **E2e tests:** Playwright, only for what component/unit tests structurally can't prove — real backend + DB round-trip, real session, real cross-page navigation. Don't duplicate existing unit/component coverage. Use the **e2e-test-writer** subagent — don't hand-write specs.

---

## Frontend Design

- Design direction: "Ops Console" — the ticket queue is treated like a live dispatch/monitoring screen, not a generic admin panel.
- Layout is a top bar plus a left sidebar. `NavBar.tsx` is the top bar: brand, signed-in user, day/night toggle, sign out, and (on mobile) the menu button that opens the sidebar. `Sidebar.tsx` is nav-only: Dashboard, Tickets, Contacts, Email, and Users (admin-only), collapsing to a slide-in drawer below the `md` breakpoint.
- Theme tokens live in `client/src/index.css`: `:root` is the light ("day") theme, `.dark` is the dark ("night") theme, both defined in OKLCH. Toggled via `ThemeToggle.tsx` + the `useTheme()` hook (`client/src/lib/useTheme.ts`), persisted to `localStorage("theme")`, and applied *before* React mounts by a blocking inline script in `index.html` — don't remove that script, it's what prevents a flash of the wrong theme.
- Fonts: **Space Grotesk** for headings (`font-heading`, via shadcn's `CardTitle`/`DialogTitle` or applied directly), **Inter** for body text (default `font-sans`), **JetBrains Mono** for data — timestamps, ticket refs, table headers (`font-mono`).
- Signal colors are semantic, not decorative — reuse them by meaning, don't invent new colors for the same concept:
  - `signal-urgent` (blue, same hue as `primary`) — needs human attention; also the primary action/button color.
  - `signal-ai` (teal) — anything AI-authored. Also used as the shared focus `ring` color in both themes.
  - `signal-resolved` (green) — resolved tickets.
  - `signal-idle` (muted gray) — closed/inactive.
- `StatusDot` (`client/src/components/StatusDot.tsx`) renders a ticket status as a colored dot, pulsing (`animate-ping`) for the two "live" states (`new`, `processing`) where the AI pipeline owns the ticket. Status metadata (label, colors, pill classes, which states are "live") is centralized in `STATUS_META` (`client/src/lib/ticketMeta.ts`) — don't hardcode status colors elsewhere.
- `AiTag` + `AI_PANEL_CLASSNAME` (`client/src/lib/styles.ts`) mark anything the AI produced (draft replies, ticket summaries, the "AI is reviewing" note) with a dashed teal border and a sparkle tag, so agents can tell machine-authored content apart from their own at a glance. Apply this wherever new AI-generated output is surfaced in the UI.
- Ticket reference codes (`TK-XXXXXX`) are derived from the real id via `formatTicketRef()` (`client/src/lib/ticketMeta.ts`) — not a fabricated sequence, so the same ticket always shows the same ref.
- Reference: `index.css`, `ThemeToggle.tsx`, `useTheme.ts`, `StatusDot.tsx`, `AiTag.tsx`, `ticketMeta.ts`, `TicketsTable.tsx`, `NavBar.tsx`, `Sidebar.tsx`.

---

## Documentation

- Code is the source of truth — if a doc (like `tech-stack.md`) disagrees with the code, trust the code.
- Product scope → `project-scope.md`
- Roadmap / build phases → `implementation-plan.md`

---

## Tools

- Use **context7** for current library docs (React, Express, Prisma, better-auth, shadcn/ui) instead of relying on memory.
