# 0004. Tenant model: shared database, tenant column, row-level security, per-tenant keys

- **Status:** Accepted 2026-12-27, revised 2026-12-27 (decisions 48 and 50)
- **Date:** 2026-12-27
- **Drivers:** AIG-04, CAS-04, INT-02, OPS-02, OPS-05, OPS-07, POL-02, POL-05, REP-03. Decisions 7, 16, 17, 21, 31, 32, 48 and 50.

## Context

The platform serves unrelated organizations, banks and public institutions, from one installation, and must also run as an isolated installation when a customer demands one. AIG-04 states the isolation rule for AI and we apply it to all data: resolve the organization from authenticated context, reject mismatches, isolate credentials, queues, files, indexes, logs and caches. OPS-05 and OPS-07 need per-tenant export and disposal. CAS-04 requires that an institution answering a complaint sees only approved extracts and never another institution's data. The operator who provisions tenants must not be able to read tenant case data (decision 21); deny by default (POL-02) applies to the operator as to everyone else. OPS-02 requires attachments and data encrypted at rest, which the key model must honor per tenant.

## Decision

One database for all tenants, with a `tenant_id` column on every tenant-owned table, an application filter on every query, and PostgreSQL row-level security as a second lock behind it.

- Every transaction starts by setting the tenant (`set_config('app.tenant_id', $1, true)`, transaction-local) from the authenticated session. Row-level security policies on every tenant table test two things: the row's tenant equals that setting, and the current database role is one the policy names. The application role has policies for `SELECT`, `INSERT` and `UPDATE`. The retention role has a tenant-bound `SELECT` policy, which a `DELETE ... WHERE` needs to target rows, and the only `DELETE` policy on any tenant table, bound to the same tenant setting, so a disposal run names its tenant before it deletes (ADR 0003, decision 48). The operator role has no policy and no grant. The migration role has an unrestricted policy, because schema changes and data backfills must see every tenant; it runs only in the deployment pipeline. A setting alone grants nothing, because any role could set it. A connection with no tenant set reads nothing.
- Four database roles exist and no runtime role owns the tables; the migration role owns the schema and runs only in the deployment pipeline. The application role serves requests, is filtered by RLS and is insert-only on history. The operator role has grants only on the global tables and no grant at all on tenant tables. The application role also has `INSERT` on the global audit table and `SELECT` on the tenant and host-binding tables, so it can log an unknown-user sign-in and resolve a tenant from a staff or public hostname before any tenant context exists. The migration role owns the schema and is used only by the deployment pipeline, never by a running service. The retention role holds the row-level `DELETE` of ADR 0003. Every tenant table has `FORCE ROW LEVEL SECURITY`, so even the migration role, which owns the tables, passes through its policy and not around it.
- Public and anonymous requests carry no identity. Their tenant comes from the channel they arrived on: our design binds each public hostname or path prefix to one tenant's channel configuration, extending INT-02's binding of a form, mailbox or endpoint. That channel is the "approved channel capability" of POL-02. The transaction sets the same tenant setting, and the tenant is never taken from user input. ADR 0008.
- `tenant_id` is `NOT NULL` and the leading column of every index that serves a list, so POL-05 predicates and RLS stay cheap.
- Attachments are encrypted with a per-tenant data key under envelope encryption and stored under tenant-prefixed paths. Queues, caches, retrieval indexes and credentials are named or keyed by tenant (AIG-04).
- Institutions that respond to a tenant's complaints (CAS-04) are parties inside that tenant with a restricted portal, not tenants. Their access is an ordinary policy grant scoped to the extracts sent to them.
- A platform operator role provisions and suspends tenants and manages installation settings. It is denied tenant case data three ways: no policy grant, no database grant on tenant tables, and RLS policies that name no operator role. Every operator action is written to the global audit table (REP-03, ADR 0003).
- An isolated installation is a separate deployment of the same stack with one tenant. No code path differs.
- Global tables (tenants, host bindings, operator accounts, installation settings, the global insert-only audit table of ADR 0003, the migration ledger) are the explicit exception list, kept in design doc 02-multi-tenancy (decision 50).

## Alternatives considered

- **Schema per tenant.** Isolation by namespace, but every migration runs once per schema, connection pooling needs a schema switch per request, and tenant count becomes an operational variable. Drizzle's migration flow assumes one schema. Lost on operational cost with no isolation gain over RLS.
- **Database per tenant.** Strongest isolation, but N databases to back up, restore and upgrade, and a cross-tenant operator console that opens N connections. This is exactly the "isolated installation" option, so we keep it for customers who demand it instead of making it the default. Lost as the default on OPS-04 cost.
- **Application filter only, no row-level security.** Simpler, but one missed `WHERE` in a report or an export leaks across tenants. Lost on POL-05 and on the section 24 acceptance check.
- **Responding institutions as tenants.** Would make a CAS-04 referral a cross-tenant link, and links convey no rights (CAS-03), so every referral would need a cross-tenant exception. Lost on model complexity.

## Consequences

- One migration, one backup, per-tenant export by one column, per-tenant disposal through the retention path of ADR 0003.
- Every code path that opens a connection must set the tenant, or run as the operator role against global tables only, or run as the retention role with the tenant set. Follow-up: a connection wrapper that refuses a query without tenant context, a test that reads each table with no tenant set and expects zero rows, a test that a retention delete with no tenant set affects zero rows, and a test that each role holds exactly the grants and policies listed here.
- RLS adds a predicate to every query. The leading `tenant_id` index rule keeps it indexed. Follow-up: measure against NFR-01 with the NFR-05 data volumes.
- Key rotation and tenant deletion must cover the data keys. Follow-up: design doc 02-multi-tenancy checklist for every new table, queue, bucket path, cache key and credential, plus the RLS policy template.
