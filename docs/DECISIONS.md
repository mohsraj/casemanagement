# Decisions log

Decisions taken with the user, in order. ADRs in `adr/` expand the technical ones. Reopen a decision only with a new entry here and, where technical, a superseding ADR.

| # | Date | Decision | Where it is applied |
|---|---|---|---|
| 1 | 2026-12-26 | Real product to build and bid with, not a demo. | STATUS.md |
| 2 | 2026-12-26 | TypeScript end to end: NestJS, Node 22, PostgreSQL 16, Drizzle, React, BullMQ on Redis, MinIO, containers. | ADR 0001, 0002, 0003, 0005 |
| 3 | 2026-12-26 | All B and P requirements in scope; X built last behind a per-tenant off switch. | traceability.md phases |
| 4 | 2026-12-26 | All identity and mail integrations in scope: LDAP, SAML, OIDC, IMAP, Exchange. | Platform track, design doc 09 |
| 5 | 2026-12-26 | Documents first: register, ADRs, domain model, tenancy and policy engine before the first migration. | DOCUMENTATION_PLAN.md |
| 6 | 2026-12-27 | Sole reviewer for now; parallel workers are Claude Code sessions; three live tracks maximum. | WORK_TRACKS.md |
| 7 | 2026-12-27 | Multi-tenant for unrelated organizations in one installation; isolated installations of the same stack where needed. | ADR 0004 |
| 8 | 2026-12-27 | No deadline yet; pace set by review capacity. | WORK_TRACKS.md cadence |
| 9 | 2026-12-27 | Prototypes allowed on `spike/` branches during the documentation phase; never merged. First spike: policy-to-SQL compilation. | WORK_TRACKS.md |
| 10 | 2026-12-27 | Private GitHub repository created by the user; GitHub Actions for CI. | Platform track |
| 11 | 2026-12-27 | One task file `TASKS.md` for day-to-day items; register for requirement status; no issue tracker until a second person joins. | TASKS.md |
| 12 | 2026-12-27 | Continuous flow, no fixed iterations; merge when green and designed; review in daily batches. | WORK_TRACKS.md |
| 13 | 2026-12-27 | UI track starts limited to component library, tokens, RTL and i18n; forms renderer and case workspace wait for design doc 01. | tracks/ui.md |
| 14 | 2026-12-27 | Spec co-owned and edited together. Markdown is the source of truth; Word archived; IDs permanent; withdrawn not deleted; changelog. | ADR 0009, requirements.md |
| 15 | 2026-12-27 | Definition of done decided section by section as each is reached. | traceability.md Notes |
| 16 | 2026-12-27 | Tenant isolation: one database, tenant column everywhere, row-level security as second lock, per-tenant attachment encryption keys. | ADR 0004, design doc 02 |
| 17 | 2026-12-27 | Institutions responding to complaints (CAS-04) are parties inside a tenant with a restricted portal, not tenants. | design doc 01, 02 |
| 18 | 2026-12-27 | Contract changes: own commit or pull request on `contract/` branch while development-only; formal Core approval later. | WORK_TRACKS.md |
| 19 | 2026-12-27 | Tracks generate their own timestamp-named migrations; CI applies all to a fresh database and fails on drift. | WORK_TRACKS.md, Platform CI |
| 20 | 2026-12-27 | Node 22 through `fnm` (winget), selected per project by `.nvmrc`; Node 16 stays for other projects. | Platform track |
| 21 | 2026-12-27 | Platform operator role: provisions and suspends tenants, denied tenant case data, every access logged. | ADR 0004, design doc 02 |
| 22 | 2026-12-27 | Each tenant brings its own identity provider (SAML or OIDC); local accounts as fallback and break-glass; LDAP sync optional for groups; anonymous reporters never authenticate. | design doc 09, 03 |
| 23 | 2026-12-27 | Configuration only, never per-tenant code. | CLAUDE.md |
| 24 | 2026-12-27 | Arabic and English for every tenant; per-tenant default and enabled languages; language codes are data. | design doc 01, UI track |
| 25 | 2026-12-27 | Monorepo: `apps/api`, `apps/worker`, `apps/web`, `apps/public`, `packages/*`, `packages/contracts` shared. | WORK_TRACKS.md |
| 26 | 2026-12-27 | shadcn/ui with Tailwind, Radix and TanStack Table; RTL via logical CSS and `dir`. | ADR 0006 |
| 27 | 2026-12-27 | REST with OpenAPI generated from controllers, zod validation, generated typed client. | ADR 0007 |
| 28 | 2026-12-27 | Separate `apps/public` for external and anonymous intake: no analytics, no shared session, restricted API. | ADR 0008 |
| 29 | 2026-12-27 | Test stack: Vitest, Testcontainers (Postgres, Redis, MinIO), Playwright. | ADR 0010 |
| 30 | 2026-12-27 | Core order: register, ADRs 0001 to 0010, policy-to-SQL spike, design docs 01 to 03. | tracks/core.md |
| 31 | 2026-12-27 | Four database roles, none owning the tables: application (runtime, RLS-filtered, insert-only on history), operator (global tables only), migration (owns schema, deploy pipeline only), retention (row-level delete). `FORCE ROW LEVEL SECURITY` everywhere; RLS policies test the tenant setting and the role: application has select, insert and update policies, retention the only delete policy, migration an unrestricted policy, operator none. | ADR 0004 |
| 32 | 2026-12-27 | Global insert-only audit table without tenant column for operator actions, unknown-user sign-in failures and pre-tenant denials; on the global-table exception list. | ADR 0003, 0004 |
| 33 | 2026-12-27 | Retention (OPS-07) is row-level per record type with a hold-check trigger. Disposition rows also go to a write-once object-store ledger outside the database backup and are replayed after restore. Audit partitioned by month for performance only, never as the disposal mechanism. | ADR 0003 |
| 34 | 2026-12-27 | Queue store not backed up; rebuilt from outbox and timer tables. PostgreSQL full-text search first; no separate index until measured against NFR-01. Periodic hash chain over audit with signed export for tamper evidence. | ADR 0003, ops doc |
| 35 | 2026-12-27 | Public intake API has its own OpenAPI document and generated client; `apps/public` never depends on the staff client. CAS-04 institution portal is not on the anonymous host; placement decided in design doc 06. | ADR 0007, 0008 |
| 36 | 2026-12-27 | TLS on every hop; database and object storage volumes encrypted at rest by host volume encryption, attachments additionally per tenant. OPS-01 inventory includes reverse proxy, metrics and alerting, log aggregation, backup tooling, key store, NTP. Licence disclosed per component; Platform chooses the queue store image (Redis 7.2, Redis 8, Valkey) and verifies MinIO licence status before the Compose stack. | ADR 0005 |
| 37 | 2026-12-27 | Component licences verified (SUP-04, decision 36). Queue store: Valkey 9.2 (BSD-3-Clause), the image is `valkey/valkey`; Redis 7.2 is the last BSD-3-Clause line and gets no further BSD releases, and Redis 8 is AGPLv3, RSALv2 or SSPLv1, so neither is used. Object store: MinIO community edition is archived (repository read-only since 2026-04-25, last release 2025-10-15, no security fixes) and is replaced by SeaweedFS (Apache-2.0, S3 API with versioning and object lock) in the Compose stack and the reference deployment; RustFS (Apache-2.0) is the named fallback; the application depends only on the S3 API. Mail sink for development: Mailpit (MIT). Arabic fonts for ADR 0006 are chosen from the SIL Open Font License 1.1 set (Noto Sans Arabic, Noto Naskh Arabic, IBM Plex Sans Arabic). ADR 0005 and ADR 0010 name MinIO and are to be amended by Core. | ADR 0005, ADR 0010, `ops/README.md`, `infra/compose.yaml` |
