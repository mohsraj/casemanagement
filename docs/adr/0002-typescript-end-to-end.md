# 0002. TypeScript end to end

- **Status:** Accepted 2026-12-26, revised 2026-12-27
- **Date:** 2026-12-26
- **Drivers:** WFL-05, POL-01, POL-05, section 10 acceptance check (fixtures through API and UI). Decisions 2 and 20.

## Context

WFL-05 requires one typed condition builder shared by routing, access, deadlines, forms, notifications, retention and assignment. The same condition tree is edited in the browser, validated on the server, evaluated at runtime and compiled to SQL predicates (POL-05). Two implementations in two languages would drift, and a drift between what the UI shows and what the server enforces would break POL-05's rule that one server-side decision applies to every surface. The team has one reviewer and three parallel tracks, so one toolchain matters.

## Decision

Use TypeScript for every application and package: NestJS on Node 22 for the API and worker, React for the staff and public web applications, Drizzle for schema and queries, zod for validation.

- The condition AST, its validator, its evaluator and all API payload schemas live in `packages/contracts` and are imported unchanged by server and browser. The browser runs the evaluator for authoring and simulation only (POL-06); every enforced decision is made on the server (POL-05).
- Zod schemas are the single definition of each payload. OpenAPI (ADR 0007) and the typed client are generated from them.
- Drizzle is chosen over other ORMs because it emits SQL we control: the policy engine appends predicates to queries, and every transaction sets the tenant context for row-level security (ADR 0004).
- Node 22 is installed through `fnm` and selected per project by `.nvmrc`; the machine's Node 16 stays for other projects. Decision 20.

## Alternatives considered

- **Python backend (FastAPI or Django) with a TypeScript frontend.** The condition builder types and validator would exist twice, once in pydantic and once in TypeScript, and the browser could never share the server's evaluator. Two toolchains, two test stacks and two dependency inventories for one reviewer. Lost on WFL-05 and team size.
- **Java with Spring, or .NET.** Mature on-premises stacks that bank IT teams know, but the same two-language problem for the shared condition builder, and a heavier container footprint. Lost for the same reason as Python.
- **Prisma instead of Drizzle.** Prisma's query engine owns the SQL, which makes appending policy predicates and per-transaction `SET LOCAL` for row-level security awkward. Lost on POL-05 and ADR 0004.

## Consequences

- One language, one AST, one validator. The T1 to T7 fixtures evaluate the same code in the UI and the API.
- Node is single-threaded per process. Heavy work (exports, report rendering, mail parsing) moves to the worker (ADR 0001).
- Drizzle is younger than Prisma or TypeORM. We accept writing some raw SQL for row-level security policies and partitioned audit tables.
- Follow-up: the `packages/contracts` conventions and the contract change process (decision 18) are written up by the Core track before the first migration.
