# HelpDesk

An AI-powered system that turns support emails into tickets and helps agents answer them faster.

---

# 🧩 Problem

* Support teams get hundreds of emails every day.
* Agents read, sort, and reply to each one by hand.
* This is slow.
* Replies often feel generic instead of personal.
* Agents spend time on simple questions instead of hard ones.

---

# 💡 Solution

HelpDesk turns every support email into a **ticket**, then uses AI to help agents handle it:

* AI reads the ticket and sorts it into a category.
* AI writes a short summary, so agents don't have to read the whole email.
* AI drafts a suggested reply using a knowledge base.
* The agent reviews the draft, edits if needed, and sends it.

Result: faster replies, less repetitive work, more time for hard problems.

---

# 👥 User Roles

* **Admin**
  * Manages agent accounts.
  * Can see and do everything an agent can.
* **Agent**
  * Handles tickets and replies to customers.
  * Cannot manage other users.
* **Customer**
  * Never logs in.
  * Just sends an email — the system turns it into a ticket automatically.

---

# ✨ Main Features

* Receive support emails and turn them into tickets
* AI classification (sorts each ticket into a category)
* AI summaries (short version of a long email)
* AI-suggested replies (using a knowledge base)
* Ticket list with filtering and sorting
* Ticket detail view
* Dashboard to see and manage all tickets
* User management (admin only)

> ⚠️ Not all of these are built yet. See [Future Features](#-future-features) for what's still planned.

---

# 🔄 User Flow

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

# 🛠️ Tech Stack

**Frontend**
* Vite + React 19 + TypeScript
* Tailwind CSS v4 + shadcn/ui
* react-hook-form + zod (form validation)
* react-router-dom (routing)
* axios + TanStack Query (data fetching)

**Backend**
* Express 5 + TypeScript
* Runs with Bun (`bun --watch`)
* zod (request body validation) — schemas shared with the frontend via the **core** package

**Shared**
* `core` — a Bun workspace package holding code (zod schemas) used by both `client` and `server`

**Database**
* PostgreSQL + Prisma ORM
* pgvector, for storing knowledge-base embeddings — *planned*

**Authentication**
* better-auth, with sessions stored in the database

**AI**
* Anthropic Claude API — for classification, summaries, and suggested replies — *planned*

**Background Jobs**
* pg-boss or BullMQ, for processing emails and AI tasks in the background — *planned*

**Deployment**
* Vercel (frontend) + Neon or Supabase (Postgres) — *planned, not yet set up*

---

# 📁 Project Structure

```
HelpDesk/
├── client/      Frontend app (React)
├── server/      Backend API (Express)
│   └── prisma/  Database schema and migrations
├── core/        Shared code (zod schemas) used by both client and server
├── e2e/         End-to-end tests (Playwright)
```

* **client/** — everything the user sees: pages, components, forms.
* **server/** — the API, authentication logic, and database access.
* **server/prisma/** — the database schema, migrations, and seed script.
* **core/** — a workspace package (`workspace:*`) for code shared between `client` and `server`, currently zod validation schemas. Ships raw TypeScript (no build step) — `client`/`server` import it directly, e.g. `import { createUserSchema } from "core"`.
* **e2e/** — automated browser tests that check real user flows (login, routes, etc.).
* **client/src/\*\*/\*.test.tsx** — component tests (Vitest + React Testing Library), sit next to the component they test.

---

# 🔐 Authentication

**How login works**
* A user enters their email and password.
* The server checks it and creates a session stored in the database.
* The browser holds a session cookie that keeps the user logged in.

**How registration works**
* Anyone can sign up at `/register` — sign-up is open to the public.
* Every new account is created as an **agent**. No one can sign up as an admin.
* The very first admin account is created separately, by the team setting up the project (a seed script), not through the sign-up form.

**Admin vs. Agent**
* Admins can manage user accounts. Agents cannot.
* Some pages (like the Users page) are only visible and reachable by admins — agents are redirected away if they try.

---

# 🗄️ Database

**Built today:**

* **User** — an account (admin or agent), with name, email, and role
* **Session** — keeps a user logged in
* **Account** — stores login credentials (e.g. hashed password)
* **Verification** — used internally by the auth system (e.g. email verification tokens)

**Planned, not built yet:**

* **Ticket** — a support request, with a status (open / resolved / closed) and a category (general question / technical question / refund request)
* **Knowledge Base** — reference articles/answers the AI uses to write suggested replies

---

# 🔌 API

* `POST /api/auth/sign-up/email` — register a new account
* `POST /api/auth/sign-in/email` — log in
* `POST /api/auth/sign-out` — log out
* `GET /api/auth/get-session` — get the current logged-in user
* `GET /api/health` — server health check
* `GET /api/health/db` — database health check

> Ticket and AI endpoints don't exist yet — they're part of the planned work.

---

# 💻 Development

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

# 🚀 Deployment

* **Frontend** → Vercel
* **Database** → Neon or Supabase (PostgreSQL)

Not yet configured — this is the plan for when the project is ready to go live.

---

# 🔮 Future Features

* Ticket creation, listing, filtering, and sorting
* AI classification, summaries, and suggested replies
* Knowledge base with vector search (pgvector)
* Inbound email webhook (turn real emails into tickets)
* Outbound email sending (replies go back to the customer)
* Background job queue for AI/email processing
* Dashboard with ticket stats (open/resolved/closed, by category)
* Admin UI for creating and managing agent accounts
* Production deployment (Vercel + Neon/Supabase)

---

# 📌 Important Notes

**Auth & Security**
* New accounts can never become admin on their own — the role is locked down on the server, not just hidden in the UI.
* The login form disables browser autofill on purpose. Don't turn it back on without checking with the team first.
* The auth API is wired up in a specific order on the server — it must run before the app reads the request body, or login breaks.
* Rate limiting is on in production and off in local development — this matches the auth library's own default, made explicit on purpose.

**Frontend Conventions**
* API calls use axios + TanStack Query (`useQuery`/`useMutation`) — not raw `fetch`, not manual `useEffect`/`useState` fetch logic.
* Forms use **react-hook-form** + **zod** (`useForm({ resolver: zodResolver(schema) })`) — not manual `useState` per field with hand-rolled validation. See `client/src/components/UserForm.tsx` or `client/src/pages/RegisterPage.tsx` for the pattern.
* When referencing or comparing a user's `role` anywhere in `client/`, use the **`Role`** enum exported from `core` (`import { Role } from "core"`, e.g. `Role.admin`, `Role.agent`) — never a hardcoded string like `"admin"` or a fresh `"admin" | "agent"` union type. This applies to component props/types, `role === ...` checks, `<option value>`s, test fixtures, everything. See `UserForm.tsx`, `UsersTable.tsx`, `RoleBadge.tsx`, `NavBar.tsx`, `RequireAuth.tsx`, `App.tsx`, and `auth-client.ts` for the pattern. Any other enum-like value shared across `client`/`server` (e.g. `TicketStatus`, `TicketCategory`) follows the same pattern — a real TS `enum` in `core/src/schemas/*.ts`, not a const object.

**Backend Conventions**
* Request bodies are validated with **zod** schemas — not manual `if` checks. Use the shared `validateBody(schema, req.body, res)` helper (`server/src/lib/validateBody.ts`) instead of calling `schema.safeParse(req.body)` by hand in each route — it does the `safeParse`, and on failure responds with `res.status(400).json({ error: z.prettifyError(...) })` and returns `undefined`. Call it as `const data = validateBody(schema, req.body, res); if (!data) return;` — see `server/src/routes/users.ts` and `server/src/routes/webhooks.ts` for the pattern.
* When setting a user's `role` in code, use the generated **`Role` enum** (`import { Role } from "../generated/prisma/client"`, e.g. `Role.agent`) — not a hardcoded string like `"agent"`. (This is the server-side counterpart to `core`'s `Role` enum used on the client — see the Frontend Conventions entry above. Prisma's generated `Role` is still a const object, not a TS `enum`, but both use the same string values, `admin`/`agent`, so they serialize identically across the client/server JSON boundary.)
* Don't wrap async route handlers in `try/catch` just to turn an error into a JSON response. Express 5 automatically forwards a rejected promise from an async handler to the error-handling middleware — let it throw, and handle it once in `server/src/middleware/errorHandler.ts` (registered last, via `app.use(errorHandler)`).

**Shared Code Conventions**
* Any zod schema used for validating data that crosses the client/server boundary (e.g. a form the frontend submits and the backend also validates) belongs in the **`core`** package, not duplicated in both places. Define it once in `core/src/schemas/<name>.ts`, export it from `core/src/index.ts`, and import it the same way from both sides: `import { createUserSchema } from "core"`.
* Client-side, pass the shared schema straight to `zodResolver(...)`. Server-side, call `.safeParse(...)` on the same schema. If you also need the inferred TS type, export it alongside the schema (e.g. `export type CreateUserInput = z.infer<typeof createUserSchema>`) instead of re-declaring it.
* `core` has no build step — it exports raw `.ts` source directly (see its `package.json` `exports` field), so there's nothing to run or rebuild after editing it; both apps pick up changes immediately.

**Docs & Tooling**
* Code is the source of truth. If a doc (like `tech-stack.md`) disagrees with the code, trust the code.
* Full product scope → `project-scope.md`
* Build phases / roadmap → `implementation-plan.md`
* Use the **context7** tool to check current library docs (React, Express, Prisma, better-auth, shadcn/ui) instead of relying on memory.
* Always use the **e2e-test-writer** subagent to write or update tests in `e2e/` — don't write Playwright specs by hand.
* Component tests live in `client/src` as `*.test.tsx` next to the component (e.g. `UserPage.tsx` → `UserPage.test.tsx`), using Vitest + React Testing Library. Mock `axios` with `vi.mock("axios")` instead of hitting the real server. For components that use TanStack Query, render with `renderWithQuery()` from `client/src/test/renderWithQuery.tsx` instead of wrapping `QueryClientProvider` by hand.
