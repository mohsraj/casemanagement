# 02. Multi-tenancy and isolation

- **Status:** Reviewed by Claude (two spec-reviewer passes and a second Claude session, 2026-12-27 and 2026-12-28); awaiting the user's own review
- **Date:** 2026-12-27
- **ADRs relied on:** 0003, 0004, 0005, 0007, 0008
- **Spec sections:** 24 (AIG-04 as the isolation rule), 17, 09, 16, 07

## Purpose

This document turns ADR 0004 into conventions a migration, a worker job, a bucket path, a cache key or a log line must follow so that two unrelated organizations on one installation can never see, infer or affect each other's data, credentials, queues or traffic. It gives the per-table checklist, the row-level security policy template for each of the four database roles (decisions 31 and 48), the list of global tables that are the only exception, the tenant resolution rule for every kind of request, the key hierarchy for attachments, the retention tables and triggers of ADR 0003, and the per-tenant export and disposal paths. It also specifies the platform operator and what it is denied.

It does not design access control inside a tenant; that is design doc 03. Tenant isolation is the outer lock. The policy engine is the inner one. Hosting, backup, restore, monitoring and support procedures are the operations document (`docs/ops/`), which inherits the rules here.

## Requirements covered

| ID | Scope | How this design meets it |
|---|---|---|
| AIG-04 | X | The isolation rule of this requirement is applied to all data, not only AI: tenant resolved from authenticated context or channel binding, mismatches rejected and logged, credentials, queues, files, indexes, logs, usage and caches keyed by tenant. The AI-specific parts (models, gateway) are inherited by the AI design doc from these conventions. |
| AIG-01 | P | Per-tenant feature switches live in tenant settings and default to off at provisioning. The AI switch is one of them. Core workflows have no dependency on any switch being on. |
| AIG-02 | P | At the data layer: a tenant's queue set is paused by name, every tenant transaction re-reads tenant status and the relevant switch inside the transaction under a per-tenant advisory lock before commit so an in-flight job cannot write late, and jobs are not replayed on reactivation. Authorization and audit of the switch itself, cancellation of in-flight gateway calls and the discarding of late results are the AI design doc. |
| OPS-02 | B | Database and object volumes encrypted by the host; attachments additionally encrypted per tenant under envelope encryption with a per-tenant key-encryption key; four database roles with least privilege; the operator credential confined to a separate operator process; administrative accounts handed over per tenant; no supplier account, remote channel or support access exists in the installation (ADR 0005). |
| OPS-05 | B | Per-tenant export is a filter on one column across every tenant table plus the tenant's objects decrypted into the export, with a manifest of counts and hashes, written as an audit event. |
| OPS-07 | P | Disposal runs under the retention role with the tenant set, through the ADR 0003 path: hold check on every tenant table, authorized release of holds, disposition row and write-once ledger, object deletion through the outbox, replay after restore covering rows and objects. Whole-tenant disposal ends with destruction of the tenant key-encryption key and its key-store backups. |
| OPS-06 | P | The operator surface requires strong authentication, API clients carry a tenant-bound scope checked before routing, logs carry correlation and tenant identifiers and no case content. Support sessions, monitoring and alerting are specified in the operations document under these conventions. |
| POL-05 | P | Lists, counts, search and exports are tenant-filtered in the database by row-level security before any policy predicate runs, so no total can reveal another tenant's rows. |
| REP-03 | P | Operator actions, unknown-user sign-in failures and pre-tenant denials go to the global append-only audit table (decision 32), protected by the same triggers and grants as tenant audit. Tenant-scoped audit stays in the tenant's partitions. |
| CAS-04 | P | A responding institution is a party inside the tenant (decision 17). Nothing crosses a tenant boundary for a bank response; extracts move inside the tenant with a one-party audience. The test is `CAS-04.institution-sees-extract-only` in design doc 01. |
| RTE-06 | P | Referrals between offices are inside one tenant and carry an extract (design doc 01). Referrals to another bank leave through the exchange adapter as an approved extract, never as a shared row. The referral lifecycle test is design doc 06. |
| INT-02 | P | The channel binding that INT-02 defines is extended with the public hostname or path prefix that resolves the tenant for unauthenticated requests (ADR 0008). |

## Concepts and vocabulary

- **Tenant.** One organization using the installation: a bank or a public institution. A row in the global `tenant` table with a status (`provisioning`, `provisioning_failed`, `active`, `suspended`, `disposing`, `disposed`).
- **Tenant context.** The tenant identifier bound to the current unit of work. In the database it is the transaction-local setting `app.tenant_id`, set with `set_config('app.tenant_id', $1, true)`. In code it is a value carried by the request or job, never a global.
- **Tenant table.** A table with a `tenant_id` column, row-level security forced, and the policy set from the template below. Every table is a tenant table unless it is on the global exception list.
- **Global table.** A table without `tenant_id`, on the exception list, readable only by the roles the list names.
- **Roles.** The four database roles of decision 31: `app_role` (runtime), `operator_role` (global tables only), `migration_role` (schema owner, deployment pipeline only), `retention_role` (row-level delete, plus the tenant-bound read it needs to delete, decision 48). Two helper roles own `SECURITY DEFINER` functions and nothing else: `guard_role` (hold lookups) and `tenant_admin_fn_role` (controlled writes to the `tenant` row).
- **Host binding.** A global row mapping a hostname or path prefix to one tenant: for public hosts it also names the INT-02 channel binding; for staff hosts it names the tenant whose identity provider handles sign-in.
- **Key-encryption key (KEK).** A per-tenant key held in the key store that wraps the tenant's data keys. Destroying it, and purging it from key-store backups, makes every object of the tenant unreadable in every backup.
- **Data key.** A per-tenant symmetric key, versioned, under which attachment content keys and tenant secrets are wrapped.
- **Content key.** The per-object encryption key of one attachment, stored wrapped on the `file` row as `content_key_wrapped` with the `data_key_version` that wraps it (design doc 01).

## Design

### Tenant resolution

Every unit of work resolves its tenant in exactly one of these ways, before it touches a tenant table. Anything else is refused and written to the global audit table as a pre-tenant denial.

| Entry point | How the tenant is resolved | Mismatch handling |
|---|---|---|
| Staff session (`apps/web`, `apps/api`) | The staff host or path prefix matches a `host_binding` of kind `staff`, which names the tenant. The sign-in runs against that tenant's identity provider configuration (decision 22), read under that tenant's context before any session exists. The `user` row created or matched belongs to that tenant. The session carries the tenant identifier; it is never read from a request parameter. | A session token presented on another tenant's host is rejected before routing and logged. |
| API client (OPS-06) | The client credential belongs to one tenant and carries a scope. The scope is checked before the policy engine runs (ADR 0007). | A credential used with a path or body naming another tenant's record resolves to nothing under row-level security and is a denial event. |
| Public and anonymous request (`apps/public`) | The hostname or path prefix matches a `host_binding` of kind `public`, which names the tenant and the channel binding. The tenant is never taken from form input (ADR 0004, ADR 0008). | An unbound host returns a generic not-found page and a global audit row. |
| Worker job | The job payload carries `tenant_id`, and the job was enqueued on that tenant's queue. The runner sets the tenant context from the payload and refuses a payload whose tenant does not match the queue. | The job is moved to a dead-letter list and an operator alert is raised; nothing is executed. |
| Scheduled sweep (timers, outbox dispatch, retention, provisioning) | Iterates tenants from the global `tenant` table as `app_role` outside any tenant transaction, then opens one tenant-scoped transaction per tenant. No query spans tenants. | Active tenants only, except: retention also takes `suspended` and `disposing`, provisioning takes `provisioning`. |
| Operator action | Operator session on the operator surface, a separate process using the `operator_role` pool. No tenant context exists and none can be set. | Any attempt to query a tenant table fails with a database permission error and is logged. |
| Migration | Deployment pipeline only, `migration_role`. | Never runs inside the services. |

The tenant-serving processes (api, worker, public) hold the `app_role` credential; the retention job holds the `retention_role` credential; only the operator process holds the `operator_role` credential. The sweep path reads the `tenant` table through the `app_role`, which has `SELECT` on it (ADR 0004).

A tenant in status `suspended` is refused at the resolution step for every entry point except operator actions and retention. Row-level security does not know about status; the connection wrapper does. What the refusal looks like is fixed per entry point, and none of it opens a tenant transaction: a staff host answers every route with a `503` page carrying the tenant's name and enabled languages (both read from the global `tenant` row), saying the service is temporarily unavailable and to contact the organization's administrator, with no sign-in form; a public host answers with a neutral `503` maintenance page in the tenant's enabled languages with no intake form and no mailbox check, so an anonymous reference or secret is never read or logged while the tenant is suspended (ANO-02); an API client gets `503` with `Retry-After`; a worker job is not started and stays queued (queues are paused). An unbound host keeps its `404`, so suspended and unknown differ only for someone who already knows the host. These responses are counted in per-tenant metrics and are not audited per request; the suspension itself is the global audit event.

### Connection wrapper

All database access goes through one wrapper per role. The tenant-serving processes have one pool, `app`. The retention job has one pool, `retention`. The operator process has one pool, `operator`. The migration role is used by the migration command in the pipeline only. A pool never changes role with `SET ROLE`.

The application wrapper exposes `withTenant(tenantId, work, options)`. It:

1. Checks the tenant exists and has an accepted status: `active` by default; `provisioning` only when called by the provisioning job with `options.provisioning`.
2. Opens a transaction, sets the transaction budget with `SET LOCAL statement_timeout` and `SET LOCAL idle_in_transaction_session_timeout` (default 30 seconds; a job class may declare up to 120 seconds; batch work such as exports, rotation and retention is chunked so that every transaction fits), and takes a shared transaction-scoped advisory lock on the tenant: `SELECT pg_advisory_xact_lock_shared(hashtextextended($1, 0))`.
3. Runs `SELECT set_config('app.tenant_id', $1, true)` with the identifier as a bound parameter; the third argument makes the setting transaction-local.
4. Runs `work` with a transaction handle that is the only way to issue queries.
5. Immediately before commit, re-reads the `tenant` row's status and, for every switch named in `options.requires` (for example the AI switch), the `tenant_setting` row, inside the same transaction. Suspension and switch-off are written under an exclusive advisory lock on the same key, so either the write committed before this transaction started its work and the re-read sees it, or the writer waits until this transaction has committed or rolled back. If the status or a required switch is no longer acceptable, the transaction is rolled back and the caller gets a `tenant_unavailable` error. This is what makes "no late writes" hold for a job that was in flight when the tenant was suspended or a switch was turned off (AIG-02), without depending on event timing.
6. Commits or rolls back. The setting and the lock die with the transaction, so a pooled connection never carries a tenant into the next request.

There is no way to obtain a query handle without going through `withTenant` or the two other wrappers. A unit test asserts that the raw pool is not exported from the database package. `SET app.tenant_id`, `set_config('app.tenant_id', ..., false)` and `SET ROLE` are forbidden by a lint rule and a test that greps the codebase.

The retention wrapper is `withTenantForDisposal(tenantId, work)`: same shape, `retention_role`, accepts tenants in `active`, `suspended` or `disposing` status. The operator wrapper is `asOperator(work)`: no tenant, `operator_role`. Suspending a tenant and turning a switch off take the exclusive advisory lock (`pg_advisory_xact_lock`) on the tenant key before writing, under a `lock_timeout` of the largest declared budget plus five seconds, so the wait is bounded by the in-flight transactions' own budget; on timeout the write is retried a configured number of times and the operator surface shows "waiting for in-flight work" with the count of shared holders from `pg_locks`; the status is written only once the lock is held, so there is no intermediate status.

### Row-level security policy template

Every tenant table gets this block in its migration, generated from one helper so that no table is written by hand. The setting is read with `current_setting('app.tenant_id', true)`, which returns `NULL` when unset. `NULL` compared to any value is not true, so a connection without a tenant reads nothing, inserts nothing and updates nothing. `nullif` guards against an empty string, which would otherwise fail the cast and raise an error instead of returning no rows; both outcomes are safe, but no rows is the behavior the tests assert.

```sql
-- tenant table template; T is the table name; the helper fills the two trigger arguments
ALTER TABLE T ENABLE ROW LEVEL SECURITY;
ALTER TABLE T FORCE ROW LEVEL SECURITY;

CREATE POLICY T_app_select ON T FOR SELECT TO app_role
  USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
CREATE POLICY T_app_insert ON T FOR INSERT TO app_role
  WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
CREATE POLICY T_app_update ON T FOR UPDATE TO app_role
  USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);

-- the retention role needs a tenant-bound read to target its deletes (decision 48);
-- its DELETE policy is the only DELETE policy on any tenant table
CREATE POLICY T_retention_select ON T FOR SELECT TO retention_role
  USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
CREATE POLICY T_retention_delete ON T FOR DELETE TO retention_role
  USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);

CREATE POLICY T_migration_all ON T TO migration_role
  USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE ON T TO app_role;
GRANT SELECT, DELETE ON T TO retention_role;
-- no grant and no policy for operator_role

-- second lock on deletes (ADR 0003): only the retention role may delete, and never under a hold.
-- Two triggers: a SECURITY INVOKER role check, then a SECURITY DEFINER hold lookup.
CREATE TRIGGER T_delete_role_guard BEFORE DELETE ON T
  FOR EACH ROW EXECUTE FUNCTION retention_only();
CREATE TRIGGER T_delete_hold_guard BEFORE DELETE ON T
  FOR EACH ROW EXECUTE FUNCTION hold_guard('<record_type>', '<parent_case_column or NULL>');
```

`retention_only()` is an ordinary (`SECURITY INVOKER`) trigger function that raises unless `current_user = 'retention_role'`; in an invoker function `current_user` is the connected role, and `SET ROLE` is forbidden, so the check is exact.

`hold_guard(record_type, parent_shape, parent_arg)` is `SECURITY DEFINER`, owned by `guard_role`, with `search_path` pinned to the schema. It is not owned by `migration_role`, so a flaw in it cannot reach the schema owner's privileges. It filters on `OLD.tenant_id`, not on the session setting, because under its own policy the setting filters nothing. It raises when `held(OLD.tenant_id, record_type, OLD.id)` is true, or when the row's parent is held, where the parent is found by the registered shape (decision 61):

| Shape | Argument | Tables |
|---|---|---|
| `self` | none | root records: `case`, `intake`, `communication`, `party`, `identity`, `trend_referral`, `user_account`, configuration tables |
| `column` | the column holding the parent's identifier and the parent's record type, chains emitted as joins to the root | `allegation`, `exhibit`, `exhibit_version`, `custody_event`, `finding`, `finding_version`, `recommendation`, `action`, `action_extension`, `decision`, `notice`, `remedy`, `review_request`, `safeguard`, `institution_request`, `intake_screening`, `case_roster`, `case_supporting_team`, `case_classification`, `allegation_subject`, `identity_disclosure`, `identity_history`, `org_unit_history`, `communication_disposition_history` |
| `poly` | the pair of columns naming the parent's type and identifier | `file` (`owner_record_type`, `owner_record_id`), `party_role`, `ownership_history`, `audit_event` (`object_type`, `object_id`), `workflow_instance`, `clock`, `task`, `extract` (`audience_record_*`, then `source_record_*`) |
| `both_ends` | the two polymorphic pairs | `record_link`: held if either end is held |
| `hold` | none | `preservation_hold`: an unreleased hold row can never be deleted, by any role |

`held(tenant_id, record_type, record_id)` is a `STABLE` `SECURITY DEFINER` function owned by `guard_role` that returns true if `preservation_hold` has an unreleased row for the record, or for any record on its parent chain up to the root, following the parent map of design doc 03 "Child records" as a generated `CASE` over record types (an allegation's parent is its case, an exhibit version's its exhibit, an extract's its audience record then its source record, and so on). It reads only identifier and parent columns. `guard_role` therefore holds `SELECT` with its own unrestricted policy (`USING (true)`) on `preservation_hold` and on every table that is a parent of another: `case`, `allegation`, `exhibit`, `finding`, `recommendation`, `action`, `decision`, `intake`, `identity`, `extract` and `record_link`; it cannot log in and owns nothing but these two functions. Polymorphic children that design doc 01 names as held through their parent (files, extracts, party roles, ownership history, audit events about the case and its children) are thereby covered, which the earlier single-column form could not do. A `subject_snapshot` or a retired `policy_version` cited by a held audit event is protected by the retention job's own check (design doc 03), not by this trigger, because the reference runs the other way. The trigger arguments are generated from the module's schema file, so the registry is the schema itself. `EXECUTE` on the trigger functions is granted to `PUBLIC` because they run only as triggers; `held` is also callable by `app_role`, so the application can show that a record is under a hold.

For a history or audit table (ADR 0003) the template differs in two lines: the update policy and the `UPDATE` grant are omitted, and the reject-update trigger is attached.

```sql
-- history table additions
GRANT SELECT, INSERT ON T TO app_role;              -- no UPDATE
CREATE TRIGGER T_reject_update BEFORE UPDATE ON T
  FOR EACH ROW EXECUTE FUNCTION reject_update();
```

For a partitioned table (`audit_event`, by month) the primary key is `(tenant_id, at, id)` because PostgreSQL requires the partition column in the key; the template and the lint accept this variant for tables declared partitioned. Partitions are created by the migration twelve months ahead and topped up by every deployment, so no runtime role ever runs DDL; the lint checks each partition's grants and policies, since a partition addressed directly does not inherit them from the parent.

Tables with a policy the template does not generate, each named here and in the lint: `disposition` has an `INSERT` policy and grant for `retention_role`, because the retention job writes the disposition row before it deletes (ADR 0003); `record_link` has an `UPDATE` policy for `retention_role` and a column-level grant `UPDATE (ended_at, ended_by, end_reason)`, because disposal end-dates the links of a disposed record with reason `disposed` and the retention role otherwise cannot update anything (decision 62); a link is deleted only when both of its ends are disposed, and the disposition's ledger entry lists the links it end-dated or deleted with their far ends, so the relationship mapping survives in the ledger (OPS-05); `preservation_hold` and the parent-chain tables listed under `held` carry a `SELECT` policy `USING (true)` for `guard_role`, which never logs in. `preservation_hold` is otherwise an ordinary tenant table written by `app_role`.

Role summary:

| Role | Policies on tenant tables | Grants on tenant tables | Grants on global tables and functions | Used by |
|---|---|---|---|---|
| `app_role` | select, insert, update (no update on history tables) | `SELECT`, `INSERT`, `UPDATE` (no `UPDATE` on history) | `SELECT` on `tenant`, `tenant_data_key`, `host_binding`; `INSERT` on `global_audit_event`; `EXECUTE` on `tenant_provision_step`, `tenant_rotate_data_key` | api, worker, public |
| `retention_role` | select, delete; insert on `disposition`; update of the three end columns on `record_link` | `SELECT`, `DELETE`; `INSERT` on `disposition`; `UPDATE (ended_at, ended_by, end_reason)` on `record_link` | `SELECT` on `tenant`, `tenant_data_key`; `INSERT`, `DELETE` on `global_audit_event`; `EXECUTE` on `tenant_mark_disposed` | retention job |
| `operator_role` | none | none | `SELECT`, `INSERT`, `UPDATE` on `tenant`, `operator_account`, `installation_setting`, `host_binding`; `SELECT`, `INSERT` on `global_audit_event` | operator process |
| `guard_role` | unrestricted select on `preservation_hold` and the parent-chain tables | `SELECT` on those tables only | owns `hold_guard` and `held` | trigger definer only, cannot log in |
| `tenant_admin_fn_role` | none | none | `UPDATE` on `tenant` (status, provisioning columns), `INSERT`, `UPDATE` on `tenant_data_key`; owns the three tenant functions | function definer only, cannot log in |
| `migration_role` | unrestricted | owner | owner | deployment pipeline |

`EXECUTE` on the three tenant functions is revoked from `PUBLIC` and granted only as listed. No runtime role owns any table; `migration_role` owns the schema and is used only by the pipeline. PostgreSQL evaluates `FORCE ROW LEVEL SECURITY` for the owner too, so even the migration role goes through its unrestricted policy rather than around row-level security, which keeps the policy set complete and testable.

### Controlled writes to the tenant row

`app_role` and `retention_role` never update `tenant` directly. Three `SECURITY DEFINER` functions owned by `tenant_admin_fn_role`, with `search_path` pinned, do it under guards:

| Function | Caller | Guards |
|---|---|---|
| `tenant_provision_step(tenant_id, step, payload)` | provisioning job as `app_role` | `tenant_id` must equal `current_setting('app.tenant_id')`; status must be `provisioning`; a step already recorded is a no-op; `kek_ref` and the first `tenant_data_key` row are written once and never overwritten; the only status transition it performs is `provisioning -> active`, and only when every step is recorded. |
| `tenant_rotate_data_key(tenant_id, new_wrapped_key)` | rotation job as `app_role` | same tenant guard; status `active`; inserts a new `tenant_data_key` version and never deletes or overwrites an old one; retiring an old version is a separate call allowed only when no `file` or `tenant_credential` row references it. |
| `tenant_mark_disposed(tenant_id)` | retention job as `retention_role` | same tenant guard; status must be `disposing`; every tenant table must have zero rows for the tenant; the only transition is `disposing -> disposed`. |

Every call writes a `global_audit_event` row.

### Per-table checklist

A migration that creates a table passes every line or is rejected in review and by the CI lint described under Tests.

1. `tenant_id uuid NOT NULL` is present, unless the table is on the global exception list below.
2. The primary key is `(tenant_id, id)`, or `(tenant_id, <partition column>, id)` for a partitioned table. `id` alone is unique too, but the composite key lets every foreign key carry the tenant.
3. Every foreign key to a tenant table is composite: `(tenant_id, parent_id) REFERENCES parent (tenant_id, id)`. A row therefore cannot reference a row of another tenant, even if the application passed the wrong identifier.
4. Every index that serves a list, a count or a search has `tenant_id` as its leading column (ADR 0004).
5. The row-level security template above is applied by the shared helper, with the history variant for append-only tables and the partitioned variant where declared, and the two delete guard triggers with the table's record type and parent column.
6. Grants are exactly those of the role summary. No `GRANT ... TO PUBLIC` on tables.
7. Polymorphic references (`record_type`, `record_id`) include `tenant_id` in the lookup and have a `record_type` check constraint (design doc 01).
8. Every column carries a data classification comment (`public`, `internal`, `sensitive`, `identity`, `secret`); the audit writer, export, log and AI data-boundary rules read it, and an unclassified column is treated as `secret` (design doc 01).
9. If the table backs a queue, cache, bucket path or credential, the matching key, prefix or name convention below is used.
10. The table's retention class and record type are declared in the retention catalogue (OPS-07, design doc 01 "Retention classes"), or the table is marked as configuration retained for the life of the tenant.

### Global table exception list

These are the only tables without `tenant_id`. Adding one requires a line in this list and a decision in `docs/DECISIONS.md` (decisions 32, 50 and 53 cover the current list).

| Table | Purpose | Readers | Writers |
|---|---|---|---|
| `tenant` | Tenant identity, status, default and enabled languages (decision 24), `kek_ref`, provisioning steps and attempt count | operator; app and retention (`SELECT` only, for resolution and sweeps) | operator; the tenant functions above |
| `tenant_data_key` | Versioned wrapped data keys per tenant: `tenant_id`, `version`, `wrapped_key`, `created_at`, `retired_at` (decision 53) | app and retention (`SELECT`) | the tenant functions above |
| `host_binding` | Hostname or path prefix to tenant, with kind `staff` or `public`; public rows also name the channel binding (ADR 0008) | operator; app (`SELECT`) | operator |
| `operator_account` | Operator identities and strong-authentication factors | operator | operator |
| `installation_setting` | Installation-wide settings: key store location, outbound proxy, time source | operator | operator |
| `global_audit_event` | Append-only: operator actions, unknown-user sign-in failures, pre-tenant denials, tenant function calls (decision 32). Reject-update trigger; `retention_only` delete trigger; no `UPDATE` or `DELETE` grant for any other role. Retained by record type like tenant audit. | operator | operator, app, retention (`INSERT`), the tenant functions |
| `schema_migrations` | The migration tool's own ledger | migration | migration |

Nothing else. In particular, users, groups, policies, workflows, calendars, identity provider configuration, credentials, outbox rows, timers, holds, dispositions and audit events are tenant tables.

### Queues, caches, files, credentials, indexes, logs

| Resource | Convention | Why |
|---|---|---|
| Queues (BullMQ) | One queue set per tenant, named `t.<tenant_id>.<purpose>` (outbox, timers, mail, ai). The worker subscribes to the queue set of every active tenant and re-reads the tenant list on a tenant status change. A job carries `tenant_id`; the runner refuses a mismatch. Status changes reach the processes two ways: a trigger on `tenant` calls `pg_notify('tenant_status', id)` and every api, public and worker process holds one `LISTEN` connection as `app_role`; and every process polls `tenant (id, status, status_changed_at)` every 15 seconds. The poll is the guarantee and the notification the fast path, so a missed notification or a restarted listener delays pausing by at most one poll interval. Correctness never depends on either: the advisory lock and the pre-commit re-read in `withTenant` are what stop late writes. | AIG-04 queues isolated; a suspended tenant's queues are paused by name; an AI shutdown pauses and drains one tenant's `ai` queue and nothing else (AIG-02). |
| Caches (Redis-compatible) | Keys prefixed `t:<tenant_id>:`. Flushing a tenant is a prefix scan. No cache holds case text. | AIG-04 caches; tenant disposal clears the prefix. |
| Attachments (S3-compatible object store; the image is Platform's choice, decision 55) | One bucket per installation, `storage_key` = `tenants/<tenant_id>/<file_uuid>`. Each object encrypted with its own content key; the content key wrapped by a tenant data key version; the data key wrapped by the tenant's KEK in the key store (ADR 0005). The `file` row stores `content_key_wrapped`, `data_key_version` and the content hash (design doc 01). | OPS-02 at rest per tenant; rotation and crypto-shredding below. |
| Disposition ledger (same store) | Separate bucket with object lock (the chosen store must support S3 object lock in compliance mode; a store without it fails ADR 0003's write-once ledger), key `ledger/<tenant_id>/<yyyy-mm>/<disposition_id>`; each entry records the record type, identifier, `storage_key` where there is an object, trigger, authorizer and time (ADR 0003). | Survives database restore; per tenant for replay of rows and objects. |
| Credentials and provider secrets | `tenant_credential` tenant table: name, kind, secret ciphertext under a tenant data key version, `data_key_version`, rotation time. Identity provider client secrets live there too and `tenant_identity_provider` references them. Adapters receive a tenant-scoped configuration object and never a key. | AIG-04 credentials; AIG-05 rotation without exposure. |
| Search | PostgreSQL full-text indexes are ordinary tenant-table indexes with `tenant_id` leading (ADR 0003). | AIG-04 indexes; no cross-tenant posting list. |
| Logs | Every log line carries `tenant_id` (or `operator`), `correlation_id`, actor identifier and action name. Never case text, identities, secrets, the anonymous secret or raw payloads (REP-03, OPS-06). The log aggregation configuration filters per tenant for handover. | AIG-04 logs. |
| Metrics and usage | Series labelled by `tenant_id`. Budgets and rate limits (AIG-06, ANO-03) counted per tenant. | AIG-04 usage. |
| Audit | `audit_event` is a tenant table partitioned by month (ADR 0003). The global table holds what has no tenant. | REP-02, REP-03. |
| Transport | TLS on every hop (decision 36): browser to reverse proxy, proxy to api and public, api and worker to PostgreSQL with `sslmode=verify-full`, to the queue store, to the object store, to the key store, and outbound to identity providers, mail and exchange endpoints with certificate verification on. No plaintext listener outside the container network. | OPS-02 "in transit". |

### Key hierarchy and rotation

Four levels: the installation master key in the key store (the Bank's KMS or HSM, Vault, or the sealed file key fallback of ADR 0005), one key-encryption key per tenant in the key store under the master key with a deterministic reference `tenants/<tenant_id>/kek`, versioned data keys per tenant wrapped by its KEK and stored in `tenant_data_key`, and one content key per attachment wrapped by a data key version and stored on the `file` row. Tenant secrets in `tenant_credential` are encrypted directly under a data key version and record which one.

- **Rotate the master key:** the key store re-wraps every tenant KEK. Nothing in the database changes.
- **Rotate a tenant KEK:** re-wrap that tenant's data key versions once, through `tenant_rotate_data_key`. Nothing else changes.
- **Rotate a tenant data key:** `tenant_rotate_data_key` inserts version n+1. A rotation job under `app_role` then re-wraps `file.content_key_wrapped` and re-encrypts `tenant_credential.ciphertext` in batches, setting `data_key_version` to n+1 on each row in the same statement, so after a crash every row says which version wraps it and the job resumes where it stopped. Version n is retired only when no row references it. No object is rewritten. `file.content_key_wrapped` and `file.data_key_version` are the two mutable columns of an otherwise immutable row (design doc 01).
- **Dispose of a tenant:** after export, record disposal and object deletion, destroy the tenant KEK in the key store and purge it from the key store's own backups or snapshots, or use a key store whose keys are non-exportable (HSM), so no backup of the key store can bring it back. The wrapped data keys in every database backup are then unrecoverable and so is every object of that tenant, whatever the master key does. The key destruction is a disposition row in the ledger. The key store choice and its backup purge procedure are an open question for IT and security and a step in the operations runbook.
- **Caches:** unwrapped data keys are cached in process memory for the lifetime of the process, and the cache entry is dropped on a tenant status change (suspended, disposing) and on a rotation, both delivered by the `tenant_status` notification and the 15-second poll described under queues, so a process cannot keep decrypting after disposal. The pre-commit status check means a process that missed the event still cannot write.

Database encryption at rest is by host volume encryption (decision 36). Per-tenant encryption of database rows is not done; the row-level security and role model is the isolation for the database, and the backup set is one volume.

### Platform operator

The operator provisions and suspends tenants and manages installation settings. It is a separate process: the same `apps/api` image started with the operator profile, in its own container that alone mounts the `operator_role` credential and serves `/operator`; the tenant-serving api containers do not mount it and do not serve that path (decision 54). The small operator view in `apps/web` loads only for operator sessions and talks only to that process. Operators authenticate with a local account and a second factor (OPS-06).

The operator is denied tenant data three ways (ADR 0004, decision 21): no policy grant in the policy engine, no database grant on tenant tables, and no row-level security policy naming `operator_role`. The operator process has no code path that calls `withTenant`. A test runs every tenant-table query as the operator role and expects a permission error, not an empty result.

There is no supplier role, supplier account, remote administration channel or telemetry in the installation (ADR 0005, SUP-04). Operator accounts are created at installation and handed to the Bank; the supplier holds none after handover (OPS-02). Approved support sessions, if the Bank wants them, are a Bank-controlled operator account with session recording, specified in the operations document (OPS-06).

Tenant status transitions:

| From | To | Who | How |
|---|---|---|---|
| (none) | `provisioning` | operator | inserts the `tenant` row with languages and host bindings; global audit row |
| `provisioning` | `active` | provisioning job (`app_role`) | `tenant_provision_step` after the last step |
| `provisioning` | `provisioning_failed` | provisioning sweep | after the configured attempt limit; operator alert; operator may reset to `provisioning` after fixing the cause |
| `active` | `suspended` | operator | under the exclusive advisory lock; queues paused |
| `suspended` | `active` | operator | queues resumed; AI jobs enqueued before a switch-off are discarded, not replayed (AIG-02) |
| `active` or `suspended` | `disposing` | operator | only after an export has been reconciled and handed over |
| `disposing` | `disposed` | retention job (`retention_role`) | `tenant_mark_disposed` after every tenant table is empty and the KEK is destroyed |

Provisioning (decision 49): the `tenant` row is the pending action and the tenant identifier is the stable execution ID (RUN-02); no operator-side queue message exists, so the operator role writes nothing but global tables. The provisioning sweep in the worker finds tenants in status `provisioning` and runs the steps below, each in its own `withTenant(tenantId, step, { provisioning: true })` transaction, recording completion through `tenant_provision_step` so a retry skips done steps:

1. Ask the key store for the KEK under the deterministic reference and for data key version 1; a retry finds the existing KEK by reference. Record `kek_ref` and the wrapped key.
2. Create the queue set; creating an existing queue is a no-op.
3. Seed the tenant's configuration: identifier series (design doc 01), the baseline complaint workflow (CAS-01), default roles, groups and teams including the central and duty queue units, the baseline policy version (design doc 03), the first local administrator account for handover (OPS-02), and the feature switches, all off (AIG-01). Each seed is an upsert on a fixed key.
4. Set `active`.

The key store and queue calls are external effects; they are idempotent by construction and bracketed by their own step records, which is the outbox pattern applied with the tenant row as the outbox. The attempt count on the `tenant` row is incremented by the sweep; past the limit the tenant goes to `provisioning_failed` and an operator alert is raised instead of silent retries.

Suspending a tenant refuses every entry point except operator and retention, pauses its queues and keeps its data; in-flight transactions fail at the pre-commit status check. Every operator action is a `global_audit_event` with actor, action, tenant and time.

### What may cross a tenant boundary

Nothing, inside the database. The three situations where data leaves a tenant are all outbound extracts through an adapter:

- **Bank response (CAS-04).** The responding institution is a party inside the complaining tenant. The approved extract is a record in that tenant with its own policy and an audience of that institution (design doc 01, `institution_request` and `extract`). The institution's portal is an authenticated surface of the same tenant (placement in design doc 06). Two institutions on the same tenant see only their own extracts because each extract's audience is one party.
- **Referral to another bank (RTE-06, OPS-03).** The approved extract leaves through the bank-to-bank exchange adapter as a message. If the receiving bank is a tenant of the same installation, the message still travels through the adapter and arrives on the receiving tenant's exchange channel as an inbound communication with its own intake. No row is shared, no link crosses tenants, and the two tenants cannot tell whether they share an installation (decision 43).
- **AI gateway (AIG-03 to AIG-06).** Outbound to the tenant's own configured endpoint with the tenant's own credential, from the tenant's own queue. Specified in the AI design doc under these conventions.

Legal and privacy approve what an extract may contain for each mandate (section 21). The platform enforces that an extract is an explicit record with an approver and an audience, never a live view.

### Per-tenant export and disposal

**Export (OPS-05).** A worker job under `app_role` with the tenant set writes, per tenant table, every row as newline-delimited JSON with the table's schema version, plus every object under the tenant's prefix decrypted into the export with its content hash (so the export is in documented formats and does not depend on the platform's keys), plus the tenant's configuration versions and audit partitions filtered by tenant, plus a manifest: row counts per table, object counts and total bytes, identifier mapping (`uuid` to display identifier), relationship mapping (the `record_link` table and every foreign key, documented), and the schema. The whole export is encrypted to a key the tenant supplies and is reconciled against live counts before it is handed over. The job writes an audit event of action `export` with the manifest hash and the requesting operator or administrator (REP-03). Row-level security guarantees the filter: the job cannot read another tenant's rows even by mistake.

**Holds (OPS-07).** `preservation_hold` (design doc 01) is a tenant table. Placing a hold needs the `place_hold` capability and releasing one needs `release_hold`, both policy grants that are denied by default; a release records the releasing authority, reason and time. The hold guard refuses any delete of a held record or of a record whose parent chain reaches a held case, whatever role runs it.

**Disposal (OPS-07, ADR 0003).** Per record type on its retention trigger, the retention job runs `withTenantForDisposal`, selects the due rows under its tenant-bound read policy, writes one `disposition` row per record (record type, identifier, tenant, trigger, authorizer, time, and `storage_key` for files) and the matching ledger object, then deletes; the hold guard rejects anything under a hold and the whole batch rolls back. For a `file`, the disposition also writes an outbox row with the disposition identifier as execution ID that deletes the object from the bucket, so the ciphertext does not outlive the row. Whole-tenant disposal is: status `disposing`, export and handover confirmed, disposal of every record type in dependency order under the retention role with the tenant set, deletion of the remaining object prefix and the queue set and cache prefix, destruction of the tenant KEK and its key-store backups, and finally `tenant_mark_disposed`, which keeps the `tenant` row with the disposition recorded in the global audit table. After a restore, the ledger replay of ADR 0003 re-disposes anything recorded after the snapshot, per tenant, rows by identifier and objects by `storage_key`, before traffic is accepted.

## Data model

This document adds or constrains these tables.

| Table | Global or tenant | Key columns | Notes |
|---|---|---|---|
| `tenant` | global | `id`, `slug`, `display_name`, `status`, `status_changed_at`, `default_language`, `enabled_languages`, `kek_ref`, `provisioning_steps`, `provisioning_attempts`, `created_at`, `disposed_at` | Never deleted. A trigger notifies `tenant_status` on every status change. |
| `tenant_data_key` | global | `tenant_id`, `version`, `wrapped_key`, `created_at`, `retired_at` | Append-only except `retired_at`. |
| `host_binding` | global | `kind` (staff, public), `host`, `path_prefix`, `tenant_id`, `channel_binding_id` (null for staff) | Unique on (`host`, `path_prefix`). |
| `operator_account` | global | `id`, `username`, `factors`, `disabled_at` | |
| `installation_setting` | global | `key`, `value`, `updated_by`, `updated_at` | |
| `global_audit_event` | global | `id`, `at`, `actor`, `action`, `tenant_id` (nullable, informational), `details`, `correlation_id` | Append-only; `tenant_id` here is a value, not a scope. |
| `tenant_setting` | tenant | `key`, `value`, `updated_by`, `updated_at` | Feature switches; all off at provisioning; switch-off takes the exclusive tenant lock. |
| `tenant_credential` | tenant | `name`, `kind`, `ciphertext`, `data_key_version`, `rotated_at` | Encrypted under a tenant data key version. |
| `tenant_identity_provider` | tenant | `kind` (saml, oidc), configuration, `credential_id`, `enabled` | Read under the tenant resolved from the staff host binding. |
| `preservation_hold` | tenant | see design doc 01 | Read by the hold guard. |
| `disposition` | tenant | `record_type`, `record_id`, `display_id`, `storage_key`, `trigger`, `authorized_by`, `at`, `ledger_key` | Written by `retention_role`; append-only. |
| `retention_catalogue` | tenant | `record_type`, `class`, `trigger`, `period`, `approved_by`, `version` | Versioned configuration (OPS-07). |
| `file` | tenant | `storage_key`, `content_key_wrapped`, `data_key_version` | See design doc 01. |

## Tenant isolation

This document is the platform default that every other design inherits. In one sentence: every unit of work has exactly one tenant or is an operator action, every table is a tenant table with the policy template unless it is on the exception list, every external resource is named by tenant, and nothing crosses a tenant except an approved extract through an adapter.

## Access control

Tenant isolation is enforced below the policy engine. Resolution happens before routing; row-level security applies before any policy predicate. The policy engine (design doc 03) therefore never sees another tenant's rows and never needs a tenant condition. Deny by default holds at this layer too: no tenant context means no rows, a wrong role means a permission error, an unbound host means not-found. Pre-tenant denials are logged to the global audit table; tenant-scoped denials to the tenant's audit (REP-03). Links convey no rights and never cross tenants, because a composite foreign key cannot point outside the tenant and `record_link` is a tenant table.

## Failure modes

- **Pooled connection reused with a stale tenant.** Impossible by construction: the setting is transaction-local and ends with the transaction. A test runs two tenants' work on a pool of size one and asserts each sees only its rows.
- **Query issued outside `withTenant`.** The raw pool is not exported; a lint rule forbids `SET app.tenant_id` and `set_config(..., false)`; at runtime a query with no setting reads nothing.
- **Worker crashes mid-job.** The job is retried on the same tenant queue with the same payload; the tenant is re-set from the payload. Job handlers are idempotent through the outbox execution ID (RUN-02).
- **Long transaction blocking a suspension.** Every tenant transaction runs under the budget set in `withTenant`, so the exclusive lock waits at most that long; a transaction that exceeds its budget is cancelled by PostgreSQL and rolled back, which releases the lock. The operator sees the wait and its cause.
- **Tenant suspended or a switch turned off during a job.** The suspension waits for the shared lock holders to finish or the job's pre-commit re-read sees the new status; either way nothing is written after the suspension is visible. The job is not retried while the tenant is suspended; queues are paused so no new job starts; on reactivation the paused queue resumes but AI jobs enqueued before the switch went off are discarded, not replayed (AIG-02).
- **Provisioning fails halfway.** Completed steps are recorded; the sweep retries the remaining steps; past the attempt limit the tenant is `provisioning_failed` with an operator alert.
- **Key store unavailable.** Attachments cannot be read or written; the rest of the platform works. The user sees a documented degraded message on file actions (section 17 acceptance check). Unwrapped data keys cached in memory keep working for a short outage.
- **Restore from backup.** The `tenant` table and tenant tables restore together. Wrapped data keys restore too, and the key store holds the KEKs independently of the database backup, so the pairing is reconcilable and a disposed tenant stays unreadable. The ledger replay re-disposes rows and objects per tenant. The full restore exercise is the operations document's runbook.
- **Export reconciliation mismatch.** The export is rejected and rerun; counts are compared under the same tenant transaction snapshot.

## Configuration and versioning

The operator configures tenants, hosts and installation settings. Tenant administrators configure their settings, credentials and identity provider under their own tenant; every change is a tenant audit event. The retention catalogue is versioned and approved per tenant. The policy template and the checklist are code in the migration helper and change only by a migration reviewed by the Core track; the CI lint pins the current template text.

## Tests

| Test | Spec check | What it asserts |
|---|---|---|
| `AIG-04.data-layer-isolation` | Section 24 acceptance check, at the data layer | Tenants A (suspended), B and C seeded with the same display identifiers. B reads only B's rows in every tenant table; C only C's; requests for A are refused at resolution; B's queue paused leaves C's jobs running. |
| `AIG-02.no-late-writes-after-suspension` | Section 24 acceptance check "no further dispatch, no late writes" | A job for B holds the shared lock mid-transaction when the operator suspends B: the suspension waits, then the job's pre-commit re-read sees `suspended` and rolls back, or the job committed first and the suspension follows; in no interleaving does a B write commit after the suspension is visible. No further B job starts; C's jobs continue; on reactivation the queued AI jobs are discarded, not replayed. Run under a deterministic interleaving harness, not timing. |
| `AIG-01.switches-off-at-provisioning` | AIG-01 | A freshly provisioned tenant has every feature switch off and every core workflow usable. |
| `AIG-04.no-tenant-reads-nothing` | ADR 0004 follow-up | Each tenant table queried as `app_role` with no setting returns zero rows; with an empty-string setting returns zero rows. |
| `AIG-04.worker-rejects-mismatch` | AIG-04 "Reject mismatches" | A job on tenant B's queue with tenant C in the payload is dead-lettered and alerted, and executes nothing. |
| `AIG-04.composite-fk-blocks-cross-tenant` | Checklist line 3 | An insert referencing another tenant's parent fails on the foreign key even when run as the migration role. |
| `02.wrapper-is-the-only-door` | ADR 0004 follow-up | The raw pool is not exported; the codebase contains no `SET app.tenant_id`, no `set_config('app.tenant_id', ..., false)` and no `SET ROLE`; two tenants' work on a pool of size one each see only their rows. |
| `02.provisioning-is-idempotent` | Decision 49, RUN-02 | Kill the provisioning job after step 1 and after step 3; the retry completes without a second KEK, duplicate queues or duplicate seeds; past the attempt limit the tenant is `provisioning_failed` and an alert exists. |
| `02.tenant-functions-guarded` | OPS-02, decision 53 | `tenant_provision_step` called for another tenant, for an `active` tenant, or to overwrite an existing key is refused; `retention_role` cannot execute it; `tenant_mark_disposed` is refused while any tenant table has rows. |
| `OPS-02.roles-hold-exact-grants` | ADR 0004 follow-up | Grants, policies and function `EXECUTE` rights on every table and function equal the role summary; the operator role gets a permission error on every tenant table; no table is owned by a runtime role; `guard_role` and `tenant_admin_fn_role` cannot log in. |
| `OPS-02.operator-denied-tenant-data` | Decision 21 | Every operator endpoint invoked with a tenant record identifier returns not-found and writes a global audit row; the operator process image has no code path to `withTenant`; the tenant-serving containers do not hold the operator credential. |
| `OPS-06.api-scope-checked-before-routing` | OPS-06 "Restrict API clients by scope" | An API credential of tenant B with read scope is refused an update, and refused on C's host, before any tenant table is touched. |
| `OPS-07.retention-delete-needs-tenant` | ADR 0004 follow-up | A delete as `retention_role` with no setting affects zero rows; with the tenant set and no hold, the due rows are deleted and one disposition row and ledger object exist per row. |
| `OPS-07.hold-reaches-polymorphic-children` | OPS-07, ADR 0003 | With a hold on a case, deleting a `file` owned by one of its exhibit versions, an `extract` whose audience record is the case, a `record_link` with the case at either end, an `audit_event` about one of its decisions and a `party_role` on one of its allegations is each rejected by the hold guard; the same rows of an unheld case delete; an unreleased `preservation_hold` row cannot be deleted by any role. |
| `OPS-07.disposal-end-dates-links` | OPS-07, OPS-05, CAS-03 | Disposing a case end-dates every link with that case at either end with reason `disposed` as `retention_role`, lists them in the disposition ledger entry with their far ends, deletes a link only when both ends are disposed, and leaves the far record's own state untouched; `retention_role` cannot update any other column of `record_link`. |
| `AIG-02.suspension-bounded-by-budget` | AIG-02, OPS-06 | A job holding a tenant transaction past its declared budget is cancelled by `statement_timeout`; a suspension requested meanwhile completes within budget plus the lock margin; a suspension against an idle tenant completes immediately; the operator surface reports the wait while it lasts. |
| `02.status-change-reaches-processes` | AIG-02, decision 63 | With the `LISTEN` connection severed, a suspension pauses the tenant's queues and drops its cached data keys within one poll interval; with it intact, within one second; the staff host answers `503` with the tenant's languages, the public host a neutral `503` with no form, and no tenant table is read for either. |
| `OPS-07.hold-blocks-and-release-is-authorized` | OPS-07 "Suspend disposal for preservation holds. Require authorized release" | With a hold on a case, disposal of the case, its exhibits and an exhibit version two steps down is rejected by the hold guard and the batch rolls back; release without `release_hold` is denied; after an authorized release with a reason, disposal proceeds. |
| `OPS-07.delete-guard-rejects-other-roles` | ADR 0003 second lock | With a test-only permissive delete policy added for `app_role` on one table, a delete as `app_role` is still rejected by `retention_only`; the same delete as `retention_role` passes the role guard. |
| `OPS-07.file-disposal-removes-object` | OPS-07 "Prevent restoration from silently reactivating" | Disposing a file deletes the object through the outbox; a database restore from before the disposal brings the row back and the ledger replay removes the row and finds no object. |
| `OPS-07.tenant-disposal-crypto-shred` | OPS-07 | After tenant disposal and a restore from an earlier database backup and an earlier key store snapshot taken before the purge step, the tenant's objects fail to decrypt because the KEK is absent from the restored key store, a process that held the data key in cache no longer decrypts, and the ledger replay re-disposes the rows. |
| `OPS-05.tenant-export-reconciles` | Section 20 Annex A row 9 | Export of tenant B: manifest counts equal live counts per table, every object is present decrypted with a matching hash, no row or object of C is present, and an `export` audit event exists. |
| `OPS-02.data-key-rotation-resumes` | OPS-02, AIG-05 | Kill the rotation job mid-batch; every row says which version wraps it; the retry finishes; version n cannot be retired while a row references it; decryption works for every file and credential afterwards. |
| `POL-05.counts-are-tenant-bound` | POL-05 "Prevent inference through filtered totals" | A count query for a list in B equals the count of B's matching rows alone. |
| `INT-02.public-host-resolves-tenant` | ADR 0008 | A request to B's public host creates an intake in B; a staff host resolves B's identity provider before any session; an unbound host returns the generic not-found and a global audit row. |
| `REP-03.pre-tenant-denials-logged` | REP-03 "sign-in decisions, denials" | An unknown-user sign-in and a session used on the wrong host each produce one `global_audit_event`; the event cannot be updated or deleted by any role but retention. |
| `02.schema-lint-tenant-column` | Checklist lines 1 to 6, 8, 10 | CI: every table has `tenant_id` leading in its primary key and in every index, the policy set and both delete guards from the template with the right arguments, grants equal to the role summary, a classification comment on every column and a retention class, or is named in the exception list; the partitioned variant is accepted only for declared partitioned tables and each partition is checked. |
| Section 17 acceptance check (restore with a paused complaint, an active hold and a pending message; disconnect external services) | Section 17 | Runbook and test in the operations document (`docs/ops/`), which uses the hold, ledger replay and key store rules defined here. |

## Open questions

| Question | Owner (section 21 role) | Needed by |
|---|---|---|
| What an approved extract may contain for a bank-to-bank referral and for an institution response, per mandate. | Legal and privacy | before design doc 06 |
| Key store for the pilot: the Bank's KMS or HSM, Vault, or the sealed file key fallback; whether it supports per-tenant KEKs natively or through key derivation; how its backups are purged of a destroyed key. | IT and security | before the Compose stack is final |
| Whether a tenant's log stream must be delivered to that tenant's own SIEM or only filterable in the shared aggregation. | IT and security | before the pilot |
| Whether approved support sessions are wanted and how they are recorded. | IT and security | before the pilot |

## Decisions log

- 2026-12-27: first draft. Decisions 40 to 43 recorded in `docs/DECISIONS.md`: composite primary and foreign keys carrying `tenant_id` with a CI schema lint; one connection pool per role and transaction-local tenant setting only, through `withTenant`; per-tenant queue sets, cache prefixes, one bucket with tenant prefixes and a key hierarchy; cross-tenant referrals always through the exchange adapter even inside one installation.
- 2026-12-27: `spec-reviewer` run, 10 findings, all applied: retention role given a tenant-bound `SELECT` policy and an `INSERT` policy on `disposition` (decision 48, ADR 0004 revised); `preservation_hold`, `disposition` and `retention_catalogue` tables placed; delete guard on every tenant table and on the global audit table, reject-update on history tables; per-tenant key-encryption key, data key cache dropped on status events, rotation covers credentials and provider secrets; provisioning driven by the `tenant` row (decision 49); pre-commit status re-check and an AIG-02 row and test; `host_binding` with staff and public kinds and `schema_migrations` recorded as global tables (decision 50); global audit protections stated; OPS-02 supplier access, OPS-06 support sessions and the section 17 acceptance check pointed to the operations document; tests added; partitioned primary key variant; lint extended.
- 2026-12-27: second `spec-reviewer` run, 15 findings, all applied (decisions 53 and 54): role check split into a `SECURITY INVOKER` `retention_only` trigger and a `SECURITY DEFINER` `hold_guard` owned by a low-privilege `guard_role` that filters on `OLD.tenant_id`, takes per-table record type and parent column arguments and pins `search_path`; tenant setting written with `set_config(..., true)` and the lint adjusted; pre-commit re-check reads the rows inside the transaction under a per-tenant advisory lock (shared in `withTenant`, exclusive for suspend and switch-off) instead of an event-refreshed cache; controlled writes to the `tenant` row through three guarded `SECURITY DEFINER` functions with explicit `EXECUTE` grants; file disposal deletes the object through the outbox and the ledger records `storage_key` so replay covers objects; crypto-shred claim qualified with key-store backup purge or non-exportable keys; versioned data keys in `tenant_data_key` with `data_key_version` on `file` and `tenant_credential` so rotation resumes after a crash; provisioning steps each in their own transaction with deterministic KEK reference, attempt limit and `provisioning_failed` status; status transition table; operator surface made a separate process holding the only operator credential; retention accepts `suspended`; delete guard test made non-vacuous; partitions pre-created by migration and lint-checked; export decrypts objects; `storage_key` and `content_key_wrapped` named consistently with design doc 01.
- 2026-12-28: second Claude session review findings, all applied (decisions 61 to 63): hold guard generalized with a `held()` resolver over the design doc 03 parent map so files, extracts, links, audit events, party roles and ownership history under a held case are protected, `guard_role` given read on the parent-chain tables with its own policy; disposal end-dates links through a column-level `UPDATE` grant and policy on `record_link` for `retention_role`, deleting only links whose both ends are disposed and listing them in the ledger; suspended-tenant responses fixed per entry point without a tenant transaction; status changes delivered by `pg_notify` plus a 15-second poll, with correctness never depending on either; transaction budget in `withTenant` and `lock_timeout` on suspension so a long transaction cannot block it beyond the budget; OPS-02 in-transit row added; `status_changed_at` and `display_name` on `tenant`; four tests added.
- 2026-12-27: second Claude session review complete. Status set to Reviewed by Claude; the user's own review is pending. Object store named generically after Platform found MinIO community edition archived (decision 55 pending the user's choice); the ledger bucket's object-lock requirement is stated as a requirement on whichever store is chosen.
