# 0011. Contracts package conventions

- **Status:** Accepted 2026-12-27
- **Date:** 2026-12-27
- **Drivers:** WFL-05 (one typed condition builder shared by every engine), POL-05 (the same decision on every surface), POL-01, RUN-02 (stable execution IDs across processes), section 10 acceptance check (fixtures through API and UI), ADR 0001 (modules import only public interfaces), ADR 0002 follow-up, decision 18.

## Context

Every track imports `packages/contracts` and nothing else from another track (`docs/WORK_TRACKS.md`). It holds the condition tree, the policy decision interface, the audit event shape, the outbox and clock interfaces, record identifier series, link types and domain events. The browser imports the same package as the server, so the condition builder, the validator and the authoring evaluator cannot drift from what the API enforces. With three parallel sessions and one reviewer, the package needs rules that keep it small, free of server dependencies, and safe to change without breaking a track that is mid-work. ADR 0002 left this as follow-up work for the Core track before the first migration.

## Decision

`packages/contracts` is a schemas-and-interfaces package with no I/O, no framework and one runtime dependency, named `@cop/contracts`; every workspace package is `@cop/<name>`.

Contents, one folder and one subpath export each:

| Subpath | Holds | Owner of edits |
|---|---|---|
| `tenant` | `TenantId`, `TenantContext`, the resolution rule as a pure function over host, path and session claims (design doc 02) | Core |
| `conditions` | `Condition`, `FieldRef`, `Operand` zod schemas and types, operator list, the validator and the pure evaluator over a subject snapshot and a loaded row (POL-01, WFL-05, design doc 03) | Core |
| `policy` | `PolicyEngine` interface, `Decision`, `Explanation`, control levels, `ResourceType` and `Action` unions, the subject snapshot shape | Core |
| `audit` | `AuditEvent` shape, action names, the `AuditWriter` interface (REP-02, REP-03) | Core |
| `records` | record type list, identifier series names, `LinkType`, display identifier format (section 22, design doc 01) | Core |
| `outbox` | outbox action types, `ExecutionId` brand and its format `exec_<uuidv7>`, dispatch result states (RUN-02) | Workflow |
| `clock` | `Clock` interface: start, pause, resume, remaining working time; the events it emits (SLA-01 to SLA-06) | Timers |
| `events` | domain event names and payload schemas, one file per publishing module | the publishing module's track |
| `api/<module>` | request and response zod schemas for that module's REST surface (ADR 0007) | the module's track |

Rules:

- **Dependencies.** `zod` is the only runtime dependency. `drizzle-orm` may be imported with `import type` for the `SQL` type that `predicateFor` returns; a lint rule rejects any value import from it and any import of NestJS, React, a database driver or another workspace package. The package reads no environment variable and makes no network or file call.
- **One definition per shape.** A zod schema is the definition; the TypeScript type is inferred from it and never written twice. Payloads that cross a process boundary (API, queue, outbox, event) always have a schema. Interfaces that are implemented in code (`PolicyEngine`, `AuditWriter`, `Clock`) are TypeScript interfaces without a schema.
- **Naming.** JSON and database fields are `snake_case`; TypeScript identifiers are `camelCase`; schemas are `<Name>Schema`, types `<Name>`; closed lists are an `as const` array with a `z.enum` built from it, so the list is iterable at runtime for the builder and the catalogue. Identifiers are branded string types (`TenantId`, `UserId`, `RecordId`) with no runtime cost.
- **Pure functions only where both sides must agree.** The condition validator and evaluator live here because the browser runs them for authoring and simulation (POL-06) and the server for enforcement. Nothing else executable lives here. The SQL compiler is in `packages/core`, because only the server emits SQL.
- **Stored JSON carries a version.** A schema whose instances are persisted (condition trees in `policy_rule`, subject snapshots, event payloads in the outbox) carries a `schema_version` field, and the package ships an `upgrade(from)` function for each past version. Running instances pin their configuration version (WFL-06, SLA-06), so an old tree must stay readable for as long as its version is pinned anywhere.
- **Compatibility.** The package is never published to a registry; the workspace uses one version through `workspace:*`. An additive change merges any time. A rename or removal keeps the old export with a `@deprecated` tag until the next milestone, and the whole-workspace type check in CI is the compatibility test: a contracts change that breaks another package does not merge.
- **Change process.** Decision 18: a contracts change is its own commit or pull request on a `contract/` branch, names the requirement IDs, and touches nothing else. The package keeps a `CHANGELOG.md` with one line per change. The Core session reviews structure and the `tenant`, `conditions`, `policy`, `audit` and `records` folders; the other folders are reviewed by their owning track.
- **Fixtures.** The section 10 fixture definitions (groups, users, cases, policy versions P0 to P3 from design doc 03) live under `packages/contracts/fixtures` so the API tests and the Playwright tests seed the same data and assert the same expectations.

## Alternatives considered

- **Each package exports its own contracts; others import the package.** Pulls server code and dependencies into the browser bundle and into every module, and breaks the ADR 0001 rule that a module imports only another module's public interface. Lost.
- **OpenAPI as the source, types generated from it.** OpenAPI cannot describe the evaluator, the operator semantics or the brand types, so the condition builder would need a second hand-written definition, which is the drift WFL-05 forbids. ADR 0007 already generates OpenAPI from the zod schemas; the direction stays schema to document. Lost.
- **Publish `@cop/contracts` to a private registry with semantic versions.** Lets a track pin an old version while it catches up, at the cost of a registry, release steps and two live versions of the condition tree in one deployment. Not justified with one reviewer and one deployment; revisit if a second installation must run an older release of a module.

## Consequences

- One place to read what the platform's parts promise each other; a new session reads `packages/contracts` before any other code.
- Tracks are forced to design their boundary before their internals, because a contracts change is reviewed on its own.
- The `import type` exception for Drizzle is a seam that a lint must guard; if it proves fragile, `predicateFor` returns an opaque `CompiledPredicate` and `packages/core` adapts it to Drizzle.
- Follow-up: the lint rules (no value imports except `zod`, no workspace imports, subpath ownership), the `CHANGELOG.md` and the first contents list are created when the workspace is set up. A `CODEOWNERS` file maps subpaths to tracks once the repository has a remote.
