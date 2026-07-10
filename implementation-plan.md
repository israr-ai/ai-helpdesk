# Implementation Plan

This plan sequences the build of the AI-Powered Ticket Management System (see `project-scope.md`) using the stack defined in `tech-stack.md` (Next.js, Prisma/Postgres, Auth.js database sessions, Claude API, pgvector, pg-boss). Work is organized into 8 phases, each ending in something runnable and testable.

## Phase 1 — Project Setup
- [ ] Initialize monorepo structure (`/client`, `/server`)
- [ ] Set up Express server with TypeScript
- [ ] Set up React app with TypeScript
- [ ] Set up PostgreSQL database

## Phase 2 — Authentication
- Install Auth.js + Prisma adapter
- Configure database session strategy
- Build sign-in page
- Add auth middleware
- Add role-check helper (admin/agent)
- Protect routes by role

## Phase 3 — User Management
- Admin-only `/admin/agents` page
- List agents
- Create agent form + action
- Deactivate/delete agent action
- Guard routes with role-check

## Phase 4 — Ticket CRUD
- Define `Ticket` Prisma model
- Create-ticket action
- Update status/category action
- Ticket list page + filtering
- Sorting on ticket list
- Ticket detail page

## Phase 5 — AI Features
- Add Anthropic SDK + API key config
- Classification prompt + Claude call
- KB schema with `pgvector` embeddings
- KB ingestion/embedding script
- Vector-similarity retrieval
- Summary generation
- Suggested-reply generation (RAG)

## Phase 6 — Email Integration
- Configure inbound email webhook
- Webhook route → create ticket
- Enqueue classification job (pg-boss)
- Outbound reply sending
- Email threading (Message-ID/In-Reply-To)
- Local inbound-email test harness

## Phase 7 — Dashboard
- Dashboard page layout
- Ticket count stats (open/resolved/closed)
- Category breakdown
- Quick filters
- Prisma aggregation queries

## Phase 8 — Polish & Deployment
- Input validation (zod)
- Error handling across routes/jobs
- pg-boss retry policy
- Basic tests
- Dockerfile + docker-compose
- Environment config for prod
- Deploy + connect production DB
- End-to-end smoke test
