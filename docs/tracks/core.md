# Track: Core

- **Key:** `core`  ·  **Branch:** `track/core`  ·  **Opens:** now
- **Scope:** tenant model, organization tree and taxonomy, groups and delegation, condition AST, access policy engine, audit log, foundation migrations, the `contracts` package.
- **Spec sections:** 04, 08, 09, 10, 22. **IDs:** ORG-01 to ORG-04, IAM-01 to IAM-06, POL-01 to POL-06, REP-02, REP-03.
- **Design documents:** ADRs 0001 to 0010, then 03 domain model, 04 multi-tenancy, 05 access policy engine (see `../DOCUMENTATION_PLAN.md`).

## Owned paths

`packages/contracts`, `packages/core`, `docs/design/01-domain-model.md`, `docs/design/02-multi-tenancy.md`, `docs/design/03-access-policy-engine.md`, `docs/adr/`, `docs/requirements/traceability.md` (structure; rows are updated by each track).

## Provides

Tenant context, policy decisions and predicates, audit writer, condition AST and evaluator, record identifier series, link type.

## Consumes

Nothing from other tracks. Platform supplies CI and the local Postgres container.

## Tasks

See the track's section in `../TASKS.md`.

## Open questions

| Question | Owner | Needed by |
|---|---|---|
| Supervisor cross-directorate visibility rule (IAM-01) | Oversight heads | before design doc 03 |
| Who may see protected cases and who handles allegations against senior leadership (POL-03) | Oversight heads | before design doc 03 |
