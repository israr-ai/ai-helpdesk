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

> ⚠️ A few things are still not built — see [Future Features](#-future-features). For exactly what exists today and how it's tested, see [Implemented Features](#-implemented-features).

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
- **SendGrid Inbound Parse** — turns real inbound email into tickets (see [Implemented Features](#-implemented-features)). Requires the recipient domain's MX record to point at `mx.sendgrid.net` and an Inbound Parse "hostname → destination URL" mapping configured in the SendGrid dashboard (or via its API).
- Outbound sending (replies back to the customer's inbox) is **not built** — agent/AI replies are currently stored in the DB and shown in-app only.

**Background Jobs**
- pg-boss (Postgres-backed queue) — processes AI classification and AI auto-resolve out of process so the webhook/API response never blocks on model latency.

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

**Auth** (better-auth, mounted at `/api/auth/*`)

| Endpoint | Purpose |
|---|---|
| `POST /api/auth/sign-up/email` | Register a new account |
| `POST /api/auth/sign-in/email` | Log in |
| `POST /api/auth/sign-out` | Log out |
| `GET /api/auth/get-session` | Get the current logged-in user |

**Users** (`server/src/routes/users.ts`, all admin-only via `requireRole(["admin"])`)

| Endpoint | Purpose |
|---|---|
| `GET /api/users` | List agents/admins |
| `POST /api/users` | Create a new user account |
| `PUT /api/users/:id` | Edit a user (name/email/role, optionally reset password) |
| `DELETE /api/users/:id` | Soft-delete a user (`deletedAt`) and revoke their sessions |

**Tickets** (`server/src/routes/tickets.ts`, all require a logged-in session via `requireAuth`)

| Endpoint | Purpose |
|---|---|
| `GET /api/tickets` | List, filter (status/category/sender), sort, paginate |
| `GET /api/tickets/stats` | Dashboard totals (open, AI-resolved %, avg. resolution time) |
| `GET /api/tickets/stats/daily` | 30-day daily volume series (dashboard chart) |
| `GET /api/tickets/assignees` | List assignable users |
| `GET /api/tickets/:id` | Ticket detail |
| `PATCH /api/tickets/:id/assignee` | Reassign |
| `PATCH /api/tickets/:id/status` | Change status |
| `PATCH /api/tickets/:id/category` | Change category |
| `GET /api/tickets/:id/replies` | List reply thread |
| `POST /api/tickets/:id/replies` | Post an agent reply |
| `POST /api/tickets/:id/replies/polish` | AI-polish a draft (not saved) |
| `POST /api/tickets/:id/summary` | AI summary of ticket + replies |

**Webhooks** (`server/src/routes/webhooks.ts`, public — no session, shared-secret guarded instead)

| Endpoint | Purpose |
|---|---|
| `POST /api/webhooks/email` | Create a ticket from generic JSON. Secret via `x-webhook-secret` header. |
| `POST /api/webhooks/sendgrid-inbound` | Create a ticket from a real inbound email (SendGrid Inbound Parse multipart). Secret via `?secret=` query param. |

**Misc**

| Endpoint | Purpose |
|---|---|
| `GET /api/health` | Server health check |
| `GET /api/health/db` | Database health check |

---

## ✅ Implemented Features

Short summary of each feature, then every test that covers it, listed one by one.

### 1. Ticket creation from email
`POST /api/webhooks/email` (generic JSON, `x-webhook-secret` header) and `POST /api/webhooks/sendgrid-inbound` (real SendGrid Inbound Parse multipart payload, `?secret=` query param) both create a `Ticket` and enqueue it for AI classification + auto-resolve. `server/src/routes/webhooks.ts`.

**Tests — `e2e/webhooks.spec.ts`** (Playwright, real backend + DB):
1. valid secret + valid body creates a new ticket
2. missing `x-webhook-secret` header is rejected with 401
3. wrong `x-webhook-secret` value is rejected with 401
4. valid secret but missing subject is rejected with 400
5. valid secret but invalid `fromEmail` is rejected with 400
6. `fromName` is optional — request without it still succeeds

> `sendgrid-inbound` has no automated test yet — verified manually via a live ngrok tunnel.

### 2. Ticket list
Paginated/sortable/filterable ticket queue. `GET /api/tickets`, client: `TicketsTable.tsx`.

**Tests — `client/src/components/TicketsTable.test.tsx`** (Vitest, mocked axios):
1. shows skeleton rows while the tickets query is pending
2. renders a row per ticket with subject, sender, status, and category
3. shows "—" for a null sender name and a null category
4. renders tickets in the order returned by the API
5. shows an empty state when there are no tickets
6. shows an error alert and hides the table when the query fails
7. requests server-side sorting when a sortable header is clicked
8. requests server-side sorting when the Sender header is clicked
9. requests tickets filtered by status when the status filter changes
10. requests uncategorized tickets when the category filter is set to "Uncategorized"
11. debounces the sender search before requesting
12. shows the current page and disables Previous on the first page
13. requests the next page when Next is clicked, and resets to page 1 on filter change
14. disables Next on the last page

### 3. Ticket detail, reply thread, assignment
Full ticket view — status/category selects, assignee dropdown, reply thread. `TicketDetailPage.tsx`, `ReplyThread.tsx`, `ReplyForm.tsx`; `PATCH /api/tickets/:id/{assignee,status,category}`, `GET`/`POST /api/tickets/:id/replies`. Replies are sanitized through DOMPurify (`SanitizedHtml.tsx`) to stop stored XSS from customer-supplied content.

**Tests — `client/src/pages/TicketDetailPage.test.tsx`** (Vitest, mocked axios):
1. shows a skeleton while the ticket query is pending
2. shows an error alert when the ticket query fails
3. renders the ticket's subject, status, category, sender, and body
4. shows "Uncategorized" when the ticket has no category
5. defaults the assignee select to "Unassigned" when no one is assigned
6. lists all fetched assignees as options
7. shows the current assignee's name when the ticket is already assigned
8. PATCHes the new assignee when a name is selected, and reflects the response
9. PATCHes a null assignee when set back to Unassigned
10. disables the assignee select while the assignment is in flight
11. PATCHes the new status when changed, and reflects the response
12. disables the status select while the update is in flight
13. PATCHes the new category when changed, and reflects the response
14. PATCHes a null category when set back to Uncategorized
15. disables the category select while the update is in flight

**Tests — `client/src/components/ReplyThread.test.tsx`** (Vitest, mocked axios):
1. fetches replies for the given ticket
2. shows a skeleton while the replies query is pending
3. shows "No replies yet." when the ticket has no replies
4. renders the reply thread with author, timestamp, and body
5. labels a customer reply distinctly from an agent reply

**Tests — `client/src/components/ReplyForm.test.tsx`** (Vitest, mocked axios):
1. renders the label, textarea, and submit button
2. disables the submit button when there is no reply
3. POSTs the reply body to the ticket's replies endpoint
4. prepends the new reply to the ticket-replies cache and clears the textarea
5. disables the submit button and shows a pending label while submitting

**Tests — `client/src/components/SanitizedHtml.test.tsx`** (Vitest):
1. sanitizes the given HTML through DOMPurify before rendering it
2. renders DOMPurify's sanitized output rather than the raw input
3. applies the given className to the wrapper

**Tests — `e2e/ticket-detail.spec.ts`** (Playwright, real backend + DB):
1. renders a freshly seeded ticket's real details, and the back link returns to /tickets
2. changing status, category, and assignee via the selects persists across a reload
3. submitting a reply appends it to the thread and persists across a reload

### 4. AI classification
Auto-assigns a `TicketCategory` on every new ticket via Groq. `classifyTicket()` in `tickets.ts`, run as pg-boss job `classify-ticket` (`jobs/classifyTicket.ts`).

**Tests — `server/src/routes/tickets.classifyTicket.test.ts`** (Bun test, mocked `ai.generateText`):
1. returns the matching category when the model replies with a known category
2. trims whitespace and normalizes case before matching
3. returns null when the model can't confidently pick a category
4. returns null for any other unrecognized model output
5. includes the subject and body in the prompt
6. throws when `GROQ_API_KEY` is not configured

### 5. AI auto-resolve
Tries to resolve a brand-new ticket from the knowledge base before a human ever sees it; falls back to a human agent if not confident. `attemptAutoResolveTicket()` in `tickets.ts`, pg-boss job `auto-resolve-ticket` + dead-letter queue (`jobs/autoResolveTicket.ts`).

**Tests — `server/src/routes/tickets.attemptAutoResolveTicket.test.ts`** (Bun test, mocked `ai.generateText`):
1. returns the model's trimmed resolution when it can confidently answer
2. returns null when the model replies with the UNRESOLVED sentinel
3. includes the knowledge base content in the system prompt
4. includes the subject and body in the prompt
5. instructs the model to reply with the UNRESOLVED sentinel when it should escalate
6. instructs the model to address the customer by name when one is known
7. falls back to a generic greeting when no customer name is known
8. instructs the model to sign off as Code with Mosh Support
9. returns null when `generateText` throws, instead of propagating the error
10. throws when `GROQ_API_KEY` is not configured

### 6. AI ticket summary
On-demand 2-4 sentence summary of a ticket + its reply history. `POST /api/tickets/:id/summary` → `summarizeTicket()`; client `TicketSummary.tsx`.

**Tests — `server/src/routes/tickets.summarizeTicket.test.ts`** (Bun test, mocked `ai.generateText`):
1. returns the model's trimmed summary
2. includes the ticket subject and original message in the transcript
3. includes each reply in the transcript, labeled by sender
4. falls back to the sender's email when there's no name on the ticket
5. throws when `GROQ_API_KEY` is not configured

**Tests — `client/src/components/TicketSummary.test.tsx`** (Vitest, mocked axios):
1. renders the subject, sender, dates, and message body
2. falls back to the sender's email in the message byline when there's no name
3. renders a Summarize button below the message
4. requests a summary and displays it when Summarize is clicked
5. re-requests a fresh summary on every click
6. shows an error message when summarizing fails

### 7. AI reply polishing
Cleans up an agent's draft reply's grammar/tone before sending, without auto-saving it. `POST /api/tickets/:id/replies/polish` → `polishReply()`.

**Tests — `server/src/routes/tickets.polishReply.test.ts`** (Bun test, mocked `ai.generateText` — the reference example for mocking `ai` in server tests, see [Testing](#testing)):
1. signs the polished text with the agent's name and the codewithmosh.com link
2. passes the raw draft as the prompt
3. instructs the model to greet the customer by first name when one is known
4. falls back to a generic greeting instruction when no customer name is known
5. throws when `GROQ_API_KEY` is not configured
6. trims whitespace from the model's output before signing

### 8. Background job processing
pg-boss queues/workers underlying #4 and #5, started once at boot (`server/src/index.ts`). `updateQueue()` re-applies retry/dead-letter config on every startup (not just first-ever creation), so config changes actually take effect.

**Tests:** none directly — exercised indirectly through the classify/auto-resolve tests above and manual/e2e ticket-creation flows.

### 9. Dashboard stats
5 stat tiles + a 30-day daily volume chart, computed by Postgres functions (`get_ticket_stats()`, `get_daily_ticket_counts()`) via `prisma.$queryRaw`. `GET /api/tickets/stats`, `/stats/daily`; client `DashboardStats.tsx`, `TicketsPerDayChart.tsx`.

**Tests — `client/src/components/DashboardStats.test.tsx`** (Vitest, mocked axios):
1. renders each stat once loaded
2. shows a dash when there's no resolution-time data yet
3. shows an error message when the stats request fails

### 10. User management (admin only)
List/create/edit/soft-delete agent+admin accounts, all behind `requireRole(["admin"])`. Create/edit go through better-auth's own APIs so password hashing stays consistent with login. `server/src/routes/users.ts`; client `UserPage.tsx`, `UserForm.tsx`, `UsersTable.tsx`, `DeleteUserDialog.tsx`.

**Tests — `client/src/components/UserForm.test.tsx`** (Vitest, mocked axios) — *create mode*:
1. renders the name, email, and password fields
2. shows validation errors and does not submit when fields are empty
3. submits the form and calls onSuccess when the API call succeeds
4. resets the fields after a successful submission
5. shows the server error message when the API call fails
6. shows a fallback error message when the API call fails without a specific message
7. disables the submit button and shows a pending label while submitting

— *edit mode*:
8. pre-fills the name and email from the given user, with an empty password
9. submits an update without a password when the password field is left blank
10. submits an update with a new password when one is provided
11. shows a validation error when the password is provided but too short
12. shows the server error message when the update fails

**Tests — `client/src/components/DeleteUserDialog.test.tsx`** (Vitest, mocked axios):
1. renders cancel and delete buttons
2. calls onCancel without deleting when Cancel is clicked
3. calls the delete API and onSuccess when confirmed
4. shows the server error message when the delete fails
5. shows a fallback error message when the delete fails without a specific message
6. disables both buttons and shows a pending label while deleting

**Tests — `client/src/pages/UserPage.test.tsx`** (Vitest, mocked axios):
1. shows skeleton rows while the users query is pending
2. renders a row per user once the query resolves
3. shows an empty state when there are no users
4. shows an error message and hides the table when the query fails
5. Create user dialog: shows the dialog when the Create user button is clicked
6. Create user dialog: hides the dialog when clicking outside
7. Create user dialog: hides the dialog when pressing Escape
8. Delete user dialog: disables the delete button for admin users
9. Delete user dialog: shows a confirmation dialog when the delete button is clicked
10. Delete user dialog: hides the dialog without deleting when Cancel is clicked
11. Edit user dialog: shows the dialog pre-filled with the row's user when the edit button is clicked
12. Edit user dialog: hides the dialog when clicking outside

**Tests — `e2e/user-management.spec.ts`** (Playwright, real backend + DB):
1. full CRUD flow: create, list, edit, and delete an agent user
2. admin accounts cannot be deleted
3. deleting an assigned agent unassigns their tickets

### 11. Auth + role-based access
better-auth email/password login; `requireAuth` on any route touching non-public data; `requireRole(["admin"])` on admin-only routes. See [Roles](#roles) and [Security](#security).

**Tests — `e2e/login.spec.ts`** (Playwright, real backend + DB):
1. valid admin credentials redirect to / and show an authenticated NavBar
2. wrong password shows the server-side error alert and stays on /login
3. unknown email shows the server-side error alert and stays on /login
4. empty email and empty password show inline validation errors and do not submit
5. malformed email shows the email format validation error
6. visiting /login while already authenticated does not force a redirect

**Tests — `e2e/route-protection.spec.ts`** (Playwright, real backend + DB):
1. unauthenticated user visiting / is redirected to /login
2. unauthenticated user visiting /user is redirected to /login
3. unauthenticated user visiting /tickets is redirected to /login
4. admin can access /user directly
5. agent (non-admin) is redirected away from /user to /
6. admin can access /tickets directly
7. agent (non-admin) can access /tickets directly, unlike the admin-only /user page
8. agent NavBar does not show the Users link
9. admin NavBar shows the Users link
10. agent NavBar shows the Tickets link
11. admin NavBar shows the Tickets link
12. session persists across a page reload
13. sign out redirects to /login and ends the session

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

Everything in the original roadmap is built except:

- **Outbound email sending** — agent/AI replies are stored in the DB and shown in-app, but never actually emailed back to the customer's inbox. The customer currently has no way to see a reply except by emailing in again.
- **Knowledge base as a real, searchable store** — today it's one static Markdown file (`server/knowledge-base.md`) passed into every AI prompt in full. A pgvector-backed table with embeddings + semantic search is needed once it grows beyond what reasonably fits in a single prompt.
- **Production deployment** — Vercel (frontend) + Neon or Supabase (Postgres) is the plan; not yet set up.
- **SendGrid Inbound Parse in production** — the current setup relies on a local ngrok tunnel for local dev/testing; a stable production endpoint (no tunnel, no manually-updated destination URL) is still needed before this can go live.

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
- Don't call real external services (Groq, the database, etc.) in these tests. Mock them with `mock.module(...)` — e.g. mocking `"ai"`'s `generateText` in `tickets.polishReply.test.ts` so no real AI call happens.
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
