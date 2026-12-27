# 0001. Modular monolith over PostgreSQL

- **Status:** Accepted 2026-12-26, revised 2026-12-27
- **Date:** 2026-12-26
- **Drivers:** RUN-01, RUN-02, OPS-01, OPS-04, NFR-03, SUP-04. Decision 2 in `docs/DECISIONS.md`.

## Context

The spec has eight modules that must ship as one integrated system, and four engines they all depend on: access policies, the shared condition builder, the workflow engine and multi-clock timers. RUN-01 requires that a state change, its business data, the audit entry and the pending external actions commit together, and that a failed step leaves the prior state untouched. The Bank installs the platform on its own hosts (OPS-01) and must back up and restore everything as one consistent set (OPS-04, NFR-03). The team is small and the Bank's IT department will operate what we hand over.

## Decision

Build one API service and one worker service, both from the same codebase, organized as modules with explicit boundaries, over one PostgreSQL database.

- A module owns its tables and exposes a typed interface. No module reads or writes another module's tables directly.
- Cross-module work inside a request runs in one database transaction. Deferred work goes through the outbox table (RUN-02) and the worker, never through a second datastore that could commit separately.
- Horizontal scale is by running more API or worker replicas, not by splitting modules into services.
- The monorepo layout (`apps/api`, `apps/worker`, `apps/web`, `apps/public`, `packages/*`) mirrors the module boundaries. Decision 25.

## Alternatives considered

- **Microservices, one per module.** Atomic commits across services need sagas or two-phase commit, which contradicts the single-transaction rule in RUN-01 and makes RUN-01's "prevent two decisions" guarantee a distributed-systems problem. Every service adds a component to size, document, monitor and restore under OPS-01 and OPS-04. Lost on operational cost for the Bank and on correctness risk.
- **A BPM or case-management product (Camunda, Flowable, a low-code suite).** The workflow engine would come ready-made, but field-level policies compiled into query predicates (POL-05), masking at every surface (POL-04) and the tenant model would have to be bolted on outside the product's own query path. Licensing and remote-control terms must be disclosed under SUP-04 and would be the product's, not ours. Lost on control over the access path and on licensing.
- **Serverless or managed cloud services.** Does not meet OPS-01, which requires on-premises installation, and moves Bank data off its premises against OPS-02.

## Consequences

- One transaction boundary, one backup set, one restore exercise. The section 17 acceptance check (restore a paused complaint, an active hold and a pending message) is a single database restore plus object storage.
- Module boundaries hold only by discipline. Follow-up: a lint rule on cross-package imports and a public interface file per module, specified in design doc 01-domain-model.
- CPU-heavy work (report rendering, bulk export, mail parsing) must run in the worker so the API stays within NFR-01. Follow-up: which work runs in the worker is specified in design doc 04-workflow-execution.
- Replacing a module later means replacing it behind its interface, not re-deploying the topology.
