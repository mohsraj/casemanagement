# Architecture decision records

One decision per record, using `../templates/adr.md`. Create or supersede with `/adr`. The non-technical decisions behind these records are in `../DECISIONS.md`.

- [0001 Modular monolith over PostgreSQL](0001-modular-monolith-over-postgresql.md) — one API and one worker from one codebase, modules with explicit boundaries, one database and one transaction.
- [0002 TypeScript end to end](0002-typescript-end-to-end.md) — NestJS on Node 22, React, Drizzle and zod; condition AST and contracts shared by server and browser.
- [0003 PostgreSQL as the single system of record with append-only history](0003-postgresql-system-of-record-append-only-history.md) — everything durable in PostgreSQL 16; audit and history tables insert-only by database grants and triggers.
- [0004 Tenant model](0004-tenant-model.md) — one database, tenant column everywhere, row-level security as second lock, per-tenant attachment keys, institutions as parties, platform operator denied tenant data.
- [0005 Container deployment, cloud-free](0005-container-deployment-cloud-free.md) — containers on customer hosts with PostgreSQL, Redis and MinIO; no undeclared external call.
- [0006 shadcn/ui with Tailwind, logical CSS for RTL](0006-shadcn-ui-tailwind-logical-css-rtl.md) — owned component source on Radix, direction from `dir`, physical CSS utilities banned.
- [0007 REST with OpenAPI, zod validation, typed client](0007-rest-openapi-from-controllers-zod-typed-client.md) — versioned REST documented from the controllers; generated client is the only API consumer.
- [0008 Separate public application](0008-separate-public-application.md) — external and anonymous intake in its own app and host, no analytics, no shared session, restricted API.
- [0009 Markdown as the spec's source of truth](0009-markdown-spec-as-source-of-truth.md) — permanent IDs, withdrawn not deleted, changelog, Word archived.
- [0010 Test stack](0010-test-stack.md) — Vitest, Testcontainers for PostgreSQL, Redis and MinIO, Playwright in both directions; T1 to T7 run through API and UI.
- [0011 Contracts package conventions](0011-contracts-package-conventions.md) — `@cop/contracts`: zod schemas and interfaces only, one runtime dependency, subpath per contract area with a named owner, versioned stored JSON, workspace-wide type check as the compatibility test.
- [0012 Object store](0012-object-store.md) — MinIO community edition is archived; one S3 adapter with a conformance suite including compliance-mode object lock; SeaweedFS first, RustFS fallback; the choice is the user's (decision 55). Proposed.
