# Complaint and Oversight Platform

Multi-tenant complaint, investigation, ethics, audit and oversight management platform for banks and
public institutions, built against the Central Bank of Syria EOI-2026-002. We are building a real
product to bid with, not a demo.

## Source of truth

- `docs/requirements/requirements.md` is the controlling spec: 122 numbered requirements in 25 sections.
  Scope labels: **B** Bank baseline (26), **P** Product (86), **X** Optional (10). It is edited directly, by pull
  request: IDs are permanent, a removed requirement is marked withdrawn, every change adds a changelog line.
  The Word document we received is archived unchanged in `docs/requirements/original/`.
- `docs/requirements/traceability.md` is the register: every requirement's phase, design doc, status and test.
- `docs/STATUS.md` is the current phase and next steps. Update it when a phase step completes.
- `docs/TASKS.md` is the single task file: day-to-day items per track and questions for the customer.
- `docs/DECISIONS.md` is the numbered log of every decision taken with the user. Check it before proposing a change of direction.
- `docs/WORK_TRACKS.md` defines the parallel tracks. A session works on ONE track, in its own worktree on branch
  `track/<key>`, and reads `docs/tracks/<key>.md` first. Edit only that track's owned paths; shared `packages/contracts`
  changes go in a separate small pull request reviewed by the Core track. If no track was named, ask which one.
- `docs/adr/` holds architecture decisions. Check them before proposing a different approach.
- `docs/design/` holds design docs. Each lists the requirement IDs it covers.

Use `/req INT-04` (or a prefix like `/req SLA`, or a section number like `/req 10`) to read requirements.
Use `/adr`, `/design-doc` and `/trace` to create or update those documents in the agreed format.

## Decisions already made (do not reopen without an ADR)

The full list is `docs/DECISIONS.md`. The ones that shape code:

- Modular monolith, TypeScript end to end: NestJS on Node 22, PostgreSQL 16 with Drizzle, React with shadcn/ui and
  Tailwind (RTL through logical CSS properties and `dir`), BullMQ on Redis for the worker, MinIO for attachments,
  containers on customer-controlled hosts. REST with OpenAPI generated from the controllers and zod validation.
- Monorepo: `apps/api`, `apps/worker`, `apps/web` (staff), `apps/public` (external and anonymous intake, no analytics,
  no shared session), `packages/*` per track, `packages/contracts` shared.
- Multi-tenant for unrelated organizations. One database, a tenant column on every table, Postgres row-level security
  as a second lock behind the application filter, per-tenant encryption keys for attachments. Institutions that respond
  to complaints (CAS-04) are parties inside a tenant. A platform operator role provisions tenants and is denied tenant data.
- Configuration only, never per-tenant code. Arabic and English for every tenant; language codes are tenant data.
- Each tenant brings its own identity provider (SAML or OIDC); local accounts as fallback; LDAP sync optional for groups.
- All B and P requirements are in scope. X requirements (AI, extra adapters) are built last behind a per-tenant off switch.
- Tests: Vitest, Testcontainers (Postgres, Redis, MinIO), Playwright. Policy fixtures T1 to T7 run through API and UI.
- Documents first, prototypes allowed on `spike/` branches that never merge. Continuous flow, no fixed iterations.

## Engineering rules

- **Deny by default.** Access decisions are made on the server, in this order: active identity, mandatory
  restrictions, explicit denials, then grants (POL-02). Missing or invalid data never produces a grant.
  Policies compile to database predicates so lists, counts, search and exports are filtered in the query (POL-05).
- **Links convey no rights.** A relationship between records explains why they are connected and never
  propagates access or closure (CAS-03, section 22).
- **Atomic transitions.** State change, business data, audit entry and outbox rows commit in one transaction (RUN-01).
  External effects go through the outbox with a stable execution ID (RUN-02). Never send email or SMS inline.
- **Append-only audit.** Audit and history tables are insert-only. Record views and denials, not only edits (REP-02, REP-03).
- **Secrets never logged.** The anonymous mailbox secret, credentials and raw case text stay out of logs and telemetry.
- **Versioned configuration.** Workflows, policies, calendars, forms and templates are versioned and published.
  Running instances pin to their version (WFL-06, SLA-06, ORG-04).
- Reference requirement IDs (e.g. `SLA-03`) in design docs, code comments at enforcement points, test names and commit messages.
- A feature is not done until the section's acceptance check is covered by an automated test or a recorded manual test in the register.

## Layout

```
CLAUDE.md                 this file
docs/requirements/        requirements.md (live spec), traceability.md, original/ (archived Word file)
docs/adr/                 NNNN-title.md architecture decision records
docs/design/              NN-topic.md design docs
docs/templates/           templates used by /adr and /design-doc
docs/ops/                 deployment, backup, restore, exit procedures
docs/integration/         adapter catalogue (directory, mail, SMS, bank exchange, AI gateway)
docs/STATUS.md            current phase and next steps (printed at session start)
docs/TASKS.md             single task file, one section per track
docs/DECISIONS.md         numbered decisions log
docs/WORK_TRACKS.md       parallel tracks, interfaces, milestones, cadence
docs/tracks/              one file per track: scope, owned paths, interfaces
scripts/                  repo tooling (Python, run with -I); extract_requirements.py imports a Word spec to imported.md
.claude/                  Claude Code settings, hooks, skills and agents
apps/, packages/          pnpm workspace (created in the code phase; not yet present)
```

## Working agreements

- Do not narrow scope to the Bank baseline. If a requirement is deferred, record it in the register with a reason.
- Ask before adding a runtime dependency that phones home or needs cloud access (OPS-01, SUP-04 forbid undisclosed external calls).
- Write documents in plain English, short sentences, one idea per sentence. Arabic UI text is handled in the i18n layer, not in docs.
- Record who reviewed a document truthfully. A review by a Claude session or agent is written as a Claude review, never as the user's; only the user records their own review, and only they move a document past "Reviewed by Claude".
- Commit only when asked. Keep commits scoped to one requirement area and name the IDs in the message.
- Tracks generate their own timestamp-named migrations; CI applies all migrations to a fresh database and fails on drift.
- Local toolchain note: the machine currently has Node 16. The project targets Node 22; install it (nvm-windows or fnm) before the code phase.
