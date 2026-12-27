# Project status

Updated: 2026-12-27

## Current phase

**Phase D: documentation before code.** Writing the foundation design documents. No application code exists yet.

## Done

- Spec received and moved to `docs/requirements/`. Markdown extraction generated (122 requirements: 26 B, 86 P, 10 X).
- Decisions: real product, multi-tenant, TypeScript stack (NestJS, Postgres, Drizzle, React, BullMQ, MinIO), all integrations in scope.
- `docs/DOCUMENTATION_PLAN.md`: the ten documents, order, coverage, reviewers and done criteria.
- `docs/WORK_TRACKS.md` and `docs/tracks/`: parallel-track model; Core, Platform and UI tracks defined and open.
- 2026-12-27 plan review: 30 decisions recorded in `docs/DECISIONS.md`; Markdown spec is the source of truth; `docs/TASKS.md` created; settings and hooks active.
- Claude Code scaffolding: CLAUDE.md, settings, hooks, skills (`/req`, `/adr`, `/design-doc`, `/trace`), `spec-reviewer` agent, templates.

## Next (in order)

1. Done: `docs/requirements/traceability.md` register (122 rows, Phase and Track assigned).
2. Done: ADRs 0001 to 0010 in `docs/adr/`, reviewed by the `spec-reviewer` agent and by a second Claude session, all findings applied (decisions 31 to 36 added); awaiting the user's own review. Next: the policy-to-SQL spike on `spike/policy-sql`.
3. Design doc 01: domain and record model (section 22).
4. Design doc 02: multi-tenancy and isolation.
5. Design doc 03: access policy engine (sections 8 to 10) with fixtures T1 to T7 as the test plan.
6. Design docs 04 workflow and execution, 05 timers and calendar, then 06 intake and channels, 07 integration catalogue, 08 deployment and operations.
7. Code phase: pnpm workspace and Node 22 toolchain exist (Platform, 2026-12-27); first migration (tenant, org tree, groups, audit), policy engine with T1 to T7 passing.

## Tracks

| Track | State | Next |
|---|---|---|
| core | open, this session | policy-to-SQL spike, design docs 01-03 |
| platform | open, session active | Done 2026-12-27: toolchain (fnm, Node 22, pnpm 12), decision 37 licences, Compose stack (`infra/`), CI skeleton, integration and ops READMEs. Next: adapter interfaces in `packages/contracts`, remaining OPS-01 component rows |
| ui | open, limited scope | shadcn/ui setup, tokens, RTL proof, i18n; renderer waits for design doc 01 |
| intake, workflow, timers | closed until M1 | |
| specialist | closed until M2 | |
| ai | closed until M3 | |

## Section to phase mapping (used by the register)

| Phase | Sections | Notes |
|---|---|---|
| 0-foundation | 04 ORG, 08 IAM, 09 POL, 10 fixtures, 16 REP-02/03, 22 | Engines everything depends on |
| 1-baseline | 01 INT-01, 05 RTE-01..03, 06 SLA-01..04, 07 CAS-01, 16 REP-01, 17 OPS-01..05 | The 26 B requirements; Annex A demo |
| 2-intake | 01, 02 COM, 03 ANO, 23 DET | Channels, mail, anonymous mailbox, deterministic routing |
| 3-workflow-cases | 11 WFL, 12 RUN, 05 RTE-04..07, 06 SLA-05..06, 07 CAS-02..06 | Workflow engine and resolution |
| 4-specialist | 13 INV, 14 ETH, 15 AUD | Investigations, ethics, audit |
| 5-ops-reporting | 16 REP-04..05, 17 OPS-06..07, 18 NFR | Measures, retention, quality targets |
| 6-ai | 24 AIG, 25 AID, 01 INT-06 | Optional, behind per-tenant off switch |
| supplier | 19 SUP, 20, 21 | Obligations and sign-off, tracked in the register, not software |

## Open decisions (owner per spec section 21)

- Sponsor: which specialist offices launch in the first release.
- Oversight heads: who receives allegations against senior leadership; supervisor visibility model.
- Service owners: business calendars, pause reasons, escalation paths, reporting denominators.
- Legal and privacy: identity disclosure, retention, anonymous logging rules.
- IT and security: hosting topology, SSO protocol and mail protocol for the pilot, backup location.
- Team: first pilot tenant and representative data volumes for NFR-05.
