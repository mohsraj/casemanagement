# Work tracks and parallel sessions

- **Status:** Agreed 2026-12-26, revised 2026-12-27 after the plan review (decisions recorded in `DECISIONS.md`)
- **Purpose:** Define how the work is split so several Claude Code sessions (and people) can build in parallel without colliding, and how their work integrates.
- **Related:** `DOCUMENTATION_PLAN.md` (the documents), `STATUS.md` (cross-track status), `requirements/traceability.md` (the board), `tracks/` (one file per track).

## Principles

1. **Foundation first, then parallel.** The policy engine, condition builder, workflow execution, timers, tenant model and record model are shared by every module. They are designed and built before module tracks open. Parallel work on modules starts only once the shared contracts exist.
2. **Tracks in continuous flow.** Each track has its own owner and its own task list in `TASKS.md`. There are no fixed iterations: a track opens a pull request whenever its tests are green and its design document is Reviewed, and the reviewer merges in one batch per day. Milestones are the integration checkpoints.
3. **Milestones are the spec's cross-cutting acceptance checks.** They force integration at known points.
4. **One session, one worktree, one track.** A session edits only the paths its track owns. Shared code changes go in as small separate pull requests first.
5. **Two files, two purposes.** Requirement status lives in `requirements/traceability.md`, one Track per row. Day-to-day tasks, bugs and questions for the Bank live in `TASKS.md`, one section per track. STATUS.md gives the cross-track view.
6. **Two gates on every merge.** The `spec-reviewer` agent reviews the diff against the requirement IDs it cites, and continuous integration runs the policy fixtures T1 to T7 plus every merged track's acceptance tests.

## Tracks

| Track | Key | Owns (paths, once the workspace exists) | Spec sections | Requirement IDs | Opens |
|---|---|---|---|---|---|
| Core | `core` | `packages/contracts`, `packages/core` (tenant, org tree, groups, policy engine, condition AST, audit log), foundation migrations | 04, 08, 09, 10, 22 | ORG-01 to ORG-04, IAM-01 to IAM-06, POL-01 to POL-06, REP-02, REP-03 | now |
| Platform | `platform` | `infra/`, `docs/ops`, `docs/integration`, `packages/adapters-*` (directory, SSO, mail, SMS), CI | 17, 18, 19, 20 | OPS-01 to OPS-07, NFR-01 to NFR-06, SUP-01 to SUP-06 | now |
| UI shell | `ui` | `apps/web` frame, `packages/ui` (shadcn/ui components, tokens, RTL rules, i18n); forms renderer and case workspace only after design doc 01 is Reviewed | NFR-04, ORG-04 | NFR-04, ORG-04 (renderer side) | now, limited |
| Intake and channels | `intake` | `apps/public` (external and anonymous intake), `packages/intake`, `packages/mail`, `packages/anonymous`, `packages/routing` | 01, 02, 03, 05, 23 | INT-01 to INT-05, COM-01 to COM-06, ANO-01 to ANO-06, RTE-01 to RTE-07, DET-01 to DET-04, ORG-05, ORG-06 | after M1 |
| Workflow and cases | `workflow` | `packages/workflow`, `packages/outbox`, `packages/tasks`, `packages/cases` | 07, 11, 12 | WFL-01 to WFL-06, RUN-01 to RUN-03, CAS-01 to CAS-06 | after M1 |
| Timers and reporting | `timers` | `packages/clocks`, `packages/calendar`, `packages/reporting` | 06, 16 | SLA-01 to SLA-06, REP-01, REP-04, REP-05 | after M1 |
| Specialist | `specialist` | `packages/investigations`, `packages/ethics`, `packages/audit` | 13, 14, 15 | INV-01 to INV-06, ETH-01 to ETH-06, AUD-01 to AUD-06 | after M2 |
| AI | `ai` | `packages/ai-gateway`, `packages/extraction` | 24, 25, INT-06 | AIG-01 to AIG-06, AID-01 to AID-06, INT-06 | after M3 |

Workspace layout (agreed 2026-12-27): a pnpm monorepo with `apps/api` (NestJS), `apps/worker` (BullMQ jobs: timers, outbox, mail polling), `apps/web` (staff application), `apps/public` (external and anonymous intake, no analytics, no shared session with the staff application) and `packages/*` as listed above, with `packages/contracts` shared.

## Interfaces between tracks

The `packages/contracts` package is the only thing every track imports. Core owns it. It holds:

- Tenant context type and the rule for resolving it from the request.
- Condition AST types, operators from POL-01, and the evaluator and predicate-compiler interfaces (WFL-05).
- Policy decision interface: `can(subject, action, resource)` returning allow or deny with an explanation, and `predicateFor(subject, action, resourceType)` for lists and counts.
- Audit event shape and the append-only writer interface.
- Outbox action types and the execution ID contract (RUN-02).
- Clock interface: start, pause, resume, remaining working time, and the events it emits (SLA-01 to SLA-06).
- Record identifier series and link type (section 22).
- Domain events each module publishes (intake registered, case assigned, transition committed, clock breached, and so on).

| Provider | Consumers | Contract |
|---|---|---|
| Core | all | tenant context, policy decisions, predicates, audit writer, condition AST |
| Workflow | Intake, Specialist, Timers | transition API, outbox, task API |
| Timers | Workflow, Intake, Reporting | clock API and breach events |
| Intake | Workflow, Timers | intake registered and case created events |
| Platform | all | adapter interfaces for directory, SSO, mail, SMS; deployment and CI |
| UI shell | all module UIs | component library, forms renderer, routing, i18n |

While the project is development-only, a change to `packages/contracts` goes in its own commit or pull request on a `contract/` branch with the requirement IDs it serves, and nothing else in it. Formal approval by the Core session starts when a second tenant or a second reviewer exists.

## Milestones

| Milestone | Proves | Tracks involved | Spec check |
|---|---|---|---|
| M1 Foundation | Tenant, org tree, groups, audit, condition AST and policy engine exist; fixtures T1 to T7 pass through API | Core, Platform (CI), UI shell (frame) | Section 10 fixtures; section 08 and 09 acceptance checks |
| M2 Baseline demo | The 26 Bank requirements work end to end on premises | all except Specialist and AI | Section 20 Annex A rows 1 to 9 |
| M3 Release exercise | One complaint from receipt to remedy with a restricted linked matter, an unavailable mailbox, a missed deadline and a restore from backup; access tests repeated after configuration changes | all except AI | Section 21 release exercise |
| M4 Specialist offices | Investigations, ethics and audit modules with their acceptance checks | Specialist, Workflow, Core | Sections 13 to 15 acceptance checks |
| M5 Optional AI | Gateway default off, per-tenant activation, extraction with review gate | AI, Core, Platform | Sections 24 and 25 acceptance checks |

## Cadence

- **No fixed iterations.** A track works through its section of `TASKS.md` and integrates when green. The reviewer reviews in one batch per day, at most.
- **Planning** happens in `TASKS.md`: add items under the track, check them off, move finished groups to Done at each milestone.
- **Review capacity:** one reviewer can carry three active tracks. Open tracks in this order: Core, Platform, UI shell now; Intake, Workflow and Timers when M1 lands (Platform's session moves to Intake); Specialist after M2; AI after M3.
- **Prototypes are allowed** during the documentation phase on `spike/<topic>` branches. Spike code never merges to `main`; it is deleted once the design document has absorbed what it taught. The first spike is policy-to-SQL predicate compilation (POL-05).

## Mechanics for Claude Code sessions

- **Worktree per track.** Each session runs in a git worktree on branch `track/<key>`. Sessions never share a working directory.
- **Track file and task file.** Each session reads `docs/tracks/<key>.md` (scope, owned paths, interfaces) and its section of `docs/TASKS.md` (tasks, questions) at start, and checks tasks off as it works.
- **Owned paths only.** A session edits files outside its owned paths only to make a contract change through its own small pull request, or to fix a red build, and says so in the pull request.
- **Register updates.** Use `/trace` to move status. Rows are disjoint between tracks, so conflicts are rare. If two tracks touch the same row, the Track column decides who updates it.
- **Migrations.** Each track generates its own timestamp-named migrations on its branch from its package's schema. CI applies every migration to a fresh database and fails on conflict or drift; a rebase regenerates the migration when two tracks collide. Nobody edits `main` by hand.
- **Design before code.** A track does not merge code for a requirement until its design document is Reviewed and the register row says `designed`. Spikes are exempt because they never merge.
- **Spec review.** Before marking a pull request ready, run the `spec-reviewer` agent on the diff and fix or answer every finding.
- **Commits.** Scoped to one requirement area, naming the IDs. No commits without the user's say.

## Branch and pull request conventions

- Branches: `track/<key>` for ongoing work, `contract/<topic>` for shared package changes, `spike/<topic>` for throwaway prototypes, `fix/<topic>` for red-build fixes.
- Pull request title: `[<key>] <what> (<IDs>)`, for example `[timers] working calendar and pause (SLA-02, SLA-03)`.
- Pull request body: requirement IDs, design document section, tests added, register rows moved, and the spec-reviewer result.
