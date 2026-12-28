# 0003. PostgreSQL as the single system of record with append-only history

- **Status:** Accepted 2026-12-26, revised 2026-12-27, amended 2026-12-28 for ADR 0012 (object store)
- **Date:** 2026-12-26
- **Drivers:** REP-02, REP-03, OPS-04, OPS-05, OPS-07, SLA-06, RUN-03. Decisions 2, 32, 33 and 34.

## Context

REP-02 requires logging views, edits, assignment, transfer and closure with prior values preserved, and forbids ordinary users from modifying or deleting history. REP-03 extends this to denials, searches, exports and administrator actions and requires the log to be protected against alteration. OPS-04 requires one backup of data, attachments, configuration, workflows, histories and timers, and a restore exercise that reconciles case states, deadlines, permissions and pending actions. SLA-06 requires timers to be reconstructed after a restore. A second store for any of these would have to be restored to the same instant.

## Decision

PostgreSQL 16 holds every record, configuration version, workflow instance, timer, outbox row and audit event. Audit and history tables are insert-only, enforced in the database, not only in code.

- The application database role has `SELECT` and `INSERT` on audit and history tables and no `UPDATE` or `DELETE`. Triggers reject updates, and reject deletes from any role but the retention role, as a second lock. No runtime role owns the tables (ADR 0004).
- Retention (OPS-07) is row-level, per record type and trigger. The retention job runs under its own database role, the only one with `DELETE` on tenant tables and their history and the only one with a `DELETE` row-level security policy (ADR 0004); it sets the tenant before each disposal. A trigger rejects the deletion of any row under an active preservation hold, so neither the job nor a mistaken release can bypass a hold. Every disposal first writes a disposition row: record type, identifier, tenant, trigger, authorizer and time.
- The disposition ledger survives independently of the database backup. Each disposition row is also appended to a write-once ledger in a separate bucket of the S3-compatible object store (ADR 0012) with object lock in compliance mode, outside the database backup set. After a restore from an older snapshot, the retention job replays the ledger and re-disposes everything recorded after the snapshot before the system accepts traffic, so a disposed record cannot come back silently (OPS-07).
- Per-tenant disposal (ADR 0004) is the same path: a row-level delete by `tenant_id` under the retention role, history and audit rows included.
- A global insert-only audit table with no tenant column records events that have no tenant: operator actions, failed sign-ins for unknown users and denials issued before a tenant is resolved (REP-03, decision 21). Only the operator role reads it.
- The workflow history table records previous and new state, workflow version, actor or service, delegation, time, reason, rule outcome and action results (RUN-03). A failed action is replayed from its history row without repeating the transition.
- Attachment bytes live in the S3-compatible object store (ADR 0005, ADR 0012). Their metadata, content hash and encryption key reference live in PostgreSQL, so a backup pair is reconcilable by hash.
- The queue store (Redis-compatible, ADR 0005) holds only transient queue state. Everything in it can be rebuilt from the outbox and timer tables, so it is not backed up.
- Full-text search uses PostgreSQL. A separate search index is not introduced until a measured need against NFR-01.
- Audit tables are partitioned by month from the first migration for query performance and archiving only. Dropping a partition is never the disposal mechanism. A partition may be detached and archived only after the retention job has verified that every row in it is disposed or past retention and under no hold.

## Alternatives considered

- **Separate audit store (Elasticsearch, Loki, or direct push to a SIEM).** Fast search over audit data, but a second component to size, secure and restore to the same instant as the database, which the section 17 restore exercise would expose. Lost on OPS-04. A one-way export to the Bank's SIEM stays available as an adapter in the integration catalogue (`docs/integration/`).
- **Event sourcing as the primary model.** Gives history for free, but every list and count would be served from projections, and POL-05 predicates would have to be applied to projections, not to the source of truth. Steep for the team and slower for NFR-01. Lost on complexity.
- **Database per concern (records, audit, configuration).** Breaks RUN-01's single transaction across state, audit and outbox. Lost on correctness.

## Consequences

- One backup is one consistent snapshot. OPS-05 export is one schema plus one object store.
- Audit volume grows with every view (REP-02). Partitioning, OPS-07 retention per record type, the hold-check trigger, the ledger bucket and the restore replay step must exist before the pilot.
- "Protect logs against alteration" (REP-03) is met by privileges and triggers. Follow-up: a periodic hash chain over audit partitions and a signed export, specified in the operations document (`docs/ops/`), gives tamper evidence beyond the database.
- Follow-up: migration convention that creates every history table with the restricted grants, the reject-update trigger and the hold-check trigger, in design doc 02-multi-tenancy. The restore runbook in `docs/ops/` includes the ledger replay and its reconciliation output.
