## AI HelpDesk

An AI-powered system that turns support emails into tickets and helps agents answer them faster.

**Live:** [ai-helpdesk-production-de17.up.railway.app](https://ai-helpdesk-production-de17.up.railway.app/)

## Screenshots

| Dashboard | Tickets |
| --- | --- |
| ![Dashboard](./docs/screenshots/dashboard.png) | ![Tickets](./docs/screenshots/tickets.png) |

## Problem

- Support teams get hundreds of emails every day.
- Agents read, sort, and reply to each one by hand — it's slow.
- Replies often feel generic instead of personal.
- Agents spend time on simple questions instead of hard ones.

## Solution

HelpDesk turns every support email into a **ticket**, then uses AI to help agents handle it:

1. AI reads the ticket and sorts it into a category.
2. AI writes a short summary, so agents don't have to read the whole email.
3. AI drafts a suggested reply using a knowledge base.
4. The agent reviews the draft, edits if needed, and sends it.

Result: faster replies, less repetitive work, more time for hard problems.

## Features

- **Ticket creation from email** — inbound support emails are automatically turned into tickets (SendGrid Inbound Parse).
- **AI classification** — every ticket is sorted into a category (general question, technical question, refund request).
- **AI summaries** — a short summary of a long email/reply thread, so agents don't have to read it all.
- **AI auto-resolve** — the AI answers simple tickets directly from a knowledge base, with human fallback when it can't.
- **AI-polished reply drafts** — the AI drafts a reply for the agent to review, edit, and send.
- **Ticket list** — filtering, searching, sorting, and pagination.
- **Ticket detail view** — full reply thread per ticket.
- **Ticket assignment** — assign tickets to an agent or to the AI agent.
- **Dashboard** — ticket stats and a daily volume chart.
- **User management** (admin only) — manage agent accounts.
- **Background job processing** — AI classification and auto-resolve run out of process so requests never block on model latency.
- **Contacts directory** — everyone who's emailed in, derived automatically from tickets.
- **Email activity log** — a combined inbound + outbound timeline.
- **Outbound email delivery** — agent and AI replies are actually emailed back to the customer (SendGrid).
- **Role-based access** — Admin and Agent roles, enforced server-side.
- **Error monitoring** — unhandled errors captured in production (Sentry).

## User Roles

- **Admin** — manages agent accounts, plus everything an agent can do.
- **Agent** — handles tickets and replies to customers.
- **Customer** — never logs in; sending an email automatically creates a ticket.

## User Flow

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

## Tech Stack

**Frontend** — Vite, React 19, TypeScript, Tailwind CSS v4, shadcn/ui, react-hook-form + zod, react-router-dom, axios + TanStack Query, TanStack Table

**Backend** — Express 5, TypeScript, runs on Bun, zod (shared schemas via the `core` package)

**Database** — PostgreSQL + Prisma ORM

**Authentication** — better-auth (database-backed sessions)

**AI** — Groq API (`@ai-sdk/groq`, model `openai/gpt-oss-20b`) for classification, summaries, auto-resolve, and reply polishing

**Email** — SendGrid Inbound Parse (inbound) + SendGrid send (outbound)

**Background jobs** — pg-boss (Postgres-backed queue)

**Error monitoring** — Sentry

**Deployment** — Railway (single service serving both API and built frontend)

## Project Structure

```
HelpDesk/
├── client/      Frontend app (React)
├── server/      Backend API (Express)
│   └── prisma/  Database schema and migrations
├── core/        Shared code (zod schemas) used by both client and server
├── e2e/         End-to-end tests (Playwright)
```

## Getting Started

```bash
bun install               # install dependencies

bun run dev                # run frontend + backend together
bun run build               # build both for production

cd server && bun run db:migrate   # run database migrations
cd server && bun run db:seed      # create the first admin account
cd server && bun run db:studio    # open a database viewer

bun run test:e2e             # run end-to-end tests
cd client && bun run test           # run component tests once
```

## Documentation

For architecture, conventions, and full implementation details, see [CLAUDE.md](./CLAUDE.md).

- Product scope → [project-scope.md](./project-scope.md)
- Roadmap / build phases → [implementation-plan.md](./implementation-plan.md)
