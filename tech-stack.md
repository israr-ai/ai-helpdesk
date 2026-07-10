# Tech Stack

## Frontend
- Next.js (App Router) + TypeScript + Tailwind + shadcn/ui
- Dashboard, ticket list/detail views, filtering/sorting via React Server Components

## Backend
- Next.js API routes (monolith with the frontend — simpler to run at this scale than a separate service)

## Database
- PostgreSQL (Neon/Supabase/Railway)
- Tables for tickets, statuses, categories, users
- `pgvector` extension for knowledge-base embeddings (no separate vector store needed at this scale)

## ORM
- Prisma — schema/migrations for tickets, statuses, categories, users, and sessions (used by the Auth.js database session strategy)

## AI
- Anthropic Claude API (Messages API) for ticket classification, summaries, and suggested replies
- Embeddings (Voyage AI or OpenAI) + `pgvector` for knowledge-base retrieval (RAG) feeding the reply-suggestion prompt

## Email Ingestion
- Inbound email webhook (Postmark or SendGrid Inbound Parse) creates a ticket row and enqueues a classification job

## Background Jobs
- `pg-boss` (Postgres-backed queue) or BullMQ + Redis for async email/AI processing, so ticket creation doesn't block on AI calls

## Auth
- Auth.js (NextAuth) with the **database session strategy** (Prisma adapter, sessions stored in Postgres — not JWT)
- Role field (`admin` / `agent`) on the user record; admin-only routes guard on this field
- Database sessions allow immediate revocation (e.g. disabling an agent account takes effect right away, unlike JWTs which stay valid until expiry)

## Deployment
- Vercel for the app (CI/CD on push, preview deployments per PR)
- Neon/Supabase for Postgres
- Upstash for Redis, if BullMQ is chosen over `pg-boss`
