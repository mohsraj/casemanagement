# Tasks

One file for day-to-day work across all tracks. Requirement status is NOT here; it lives in `requirements/traceability.md`.
Check items off as they finish. At each milestone move finished groups to Done and trim.

## Core

- [x] Generate `requirements/traceability.md` from the spec with Phase and Track columns
- [x] ADR 0001 modular monolith
- [x] ADR 0002 TypeScript stack
- [x] ADR 0003 PostgreSQL system of record, append-only history
- [x] ADR 0004 tenant model (shared database, RLS, per-tenant keys, institutions as parties, platform operator)
- [x] ADR 0005 container deployment, cloud-free
- [x] ADR 0006 shadcn/ui and RTL approach
- [x] ADR 0007 REST with OpenAPI
- [x] ADR 0008 separate public application
- [x] ADR 0009 Markdown spec as source of truth
- [x] ADR 0010 test stack
- [x] Spike: policy condition tree to SQL predicate compilation on `spike/policy-sql` (POL-01, POL-05); 14 tests green against Testcontainers PostgreSQL 16 on 2026-12-28; findings in design doc 03 "Spike findings"; branch and worktree deleted (decision 66)
- [x] Design doc 01 domain and record model; walk both section 22 trace-back scenarios (Reviewed 2026-12-27)
- [x] Design doc 02 multi-tenancy and isolation; per-table checklist; RLS policy template; operator role (Reviewed 2026-12-27)
- [x] Design doc 03 access policy engine; T1 to T7 as named tests; predicate compilation per POL-01 operator (Reviewed 2026-12-27; spike findings section pending)
- [x] ADR 0011 contracts package conventions (ADR 0002 follow-up, decision 60)
- [x] ADR 0012 object store, Proposed: requirements, adapter and conformance suite, SeaweedFS then RustFS; the user chooses (decision 55)
- [x] Apply the user's second review round to docs 01 and 02 (decisions 61 to 64), ORG-04 back to open, decision 42 amended (2026-12-28)
- [ ] First migration plan: ordered foundation migrations, role bootstrap, tooling, physical table names, lint and CI gate; a section of design doc 02
- [x] Run `spec-reviewer` on each design doc and record the result in its decisions log (two passes each: 01: 21 then 22 findings, 02: 10 then 15, 03: 18 then 14; all applied 2026-12-27)

## Platform

- [ ] Install `fnm` through winget on the development machine; verify `.nvmrc` selects Node 22; install pnpm
- [ ] Choose the queue store image (Redis 7.2 BSD, Redis 8 AGPL or Valkey BSD), verify MinIO community edition licence status, list font licences; record in `DECISIONS.md` (SUP-04, decision 36)
- [ ] Docker Compose for local development: Postgres 16, queue store, MinIO, mail sink; `docs/ops/local-development.md`
- [ ] GitHub Actions CI skeleton: lint, type check, unit tests, migration clean-apply job, policy fixtures gate (allowed to fail until M1)
- [ ] `docs/integration/README.md`: adapter categories, per-tenant configuration shape, degraded-mode rule
- [ ] `docs/ops/README.md`: topology sketch and the OPS-01 dependency list format
- [ ] Push the repository once the user provides the GitHub remote

## UI shell

- [ ] ADR 0006 is Core's; UI consumes it. Set up `packages/ui` with shadcn/ui, Tailwind, logical CSS properties
- [ ] Design tokens and typography for Arabic and English; mixed-script test strings (NFR-04)
- [ ] i18n setup with per-tenant language list as data
- [ ] Prove RTL with one mixed Arabic and English screen before building further
- [ ] Application frame: navigation and work queue layout only (CAS-02 skeleton waits for design doc 01)
- [ ] Accessibility checks in CI: keyboard navigation, focus order, labels

## Questions for the Bank or first customer

- [ ] Supervisor cross-directorate visibility rule (IAM-01) — Oversight heads
- [ ] Who may see protected cases; who handles allegations against senior leadership (POL-03) — Oversight heads
- [ ] SSO protocol and identity provider; mail protocol for the pilot — IT and security
- [ ] Business calendars, pause reasons, escalation paths, reporting denominators — Service owners
- [ ] Identity disclosure, retention, anonymous logging rules — Legal and privacy

## Done

- 2026-12-26: spec imported, decisions 1 to 5, Claude Code scaffolding, documentation plan, work tracks.
- 2026-12-27: plan review (decisions 6 to 30), settings and hooks active, Markdown spec as source, this file.
