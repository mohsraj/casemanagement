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
- [x] Design doc 03 access policy engine; T1 to T7 as named tests; predicate compilation per POL-01 operator (Reviewed 2026-12-27; spike findings written 2026-12-28)
- [x] ADR 0011 contracts package conventions (ADR 0002 follow-up, decision 60)
- [x] ADR 0012 object store, Proposed: requirements, adapter and conformance suite, SeaweedFS then RustFS; the user chooses (decision 55)
- [x] Apply the coordinating session's second review round to docs 01 and 02 (decisions 61 to 64), ORG-04 back to open, decision 42 amended (2026-12-28)
- [ ] First migration plan: ordered foundation migrations, role bootstrap, tooling, physical table names, lint and CI gate; a section of design doc 02
- [x] Run `spec-reviewer` on each design doc and record the result in its decisions log (two passes each: 01: 21 then 22 findings, 02: 10 then 15, 03: 18 then 14; all applied 2026-12-27)

## Platform

- [x] Install `fnm` through winget on the development machine; verify `.nvmrc` selects Node 22; install pnpm (fnm 1.39, Node 22.24, pnpm 12.31 via corepack; PowerShell profile needs `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` by the user)
- [x] Choose the queue store image (Redis 7.2 BSD, Redis 8 AGPL or Valkey BSD), verify MinIO community edition licence status, list font licences; record in `DECISIONS.md` (SUP-04, decision 36) — decision 55: Valkey, SeaweedFS replaces archived MinIO, OFL fonts
- [x] Core: ADR 0012 (object store, Proposed) and amendments to ADR 0003, 0005 and 0010 for decision 55; cites `docs/ops/object-store-verification.md` (merged 2026-12-28)
- [x] Adopt design doc 02 role names in `infra/postgres/init/01-roles.sql`, compose, CI and local-development.md (migration_role, app_role, operator_role, retention_role, guard_role, tenant_admin_fn_role); volume recreated and verified 2026-12-27
- [x] Object lock proof on SeaweedFS 4.59: compliance retention, legal hold, versioning, restart persistence; 54 steps, 0 failed; `docs/ops/object-store-verification.md`, scripts in `infra/verification/object-lock/`
- [x] Facts table for ADR 0012 (SeaweedFS, Garage, RustFS, Ceph RGW) in the same file
- [x] Ops README: shared filer store for SeaweedFS HA, key store lost-connectivity entry
- [x] Draft adapter interfaces in `docs/integration/adapter-interfaces.md` (DirectorySource, IdentityProvider, MailboxSource, MailSender, SmsSender with health() and describe())
- [x] Docker Compose for local development: Postgres 16, queue store, S3 store, mail sink; `docs/ops/local-development.md` (`infra/compose.yaml`, verified healthy 2026-12-27)
- [x] GitHub Actions CI skeleton: lint, type check, unit tests, migration clean-apply job, policy fixtures gate (allowed to fail until M1) — `.github/workflows/ci.yml`, plus licence gate and Compose validation; root `package.json` and `pnpm-workspace.yaml` created
- [ ] Remove `continue-on-error` from the policy-fixtures job at M1
- [x] `docs/integration/README.md`: adapter categories, per-tenant configuration shape, degraded-mode rule
- [x] `docs/ops/README.md`: topology sketch and the OPS-01 dependency list format
- [ ] Move the adapter interfaces from `docs/integration/adapter-interfaces.md` into `packages/contracts` in a `contract/` pull request once Core publishes the tenant context type
- [ ] Pick reverse proxy, metrics, log aggregation, backup tooling, key store and NTP client images; add their OPS-01 rows
- [x] Push the repository once the user provides the GitHub remote (github.com/mohsraj/casemanagement, 2026-12-27)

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
