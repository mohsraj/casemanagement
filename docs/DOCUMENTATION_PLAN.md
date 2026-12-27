# Documentation plan

- **Status:** Agreed 2026-12-26, revised 2026-12-27 after the plan review
- **Purpose:** Define the ten documents that must exist before and during the code phase, what each one answers, which requirements it covers, who reviews it, and when it is done.
- **Source:** `requirements/requirements.md` (the live spec, 122 requirements, sections 01 to 25). The Word document we received is archived under `requirements/original/`.

## Why documents first

The specification has four engines that every module depends on: field-based access policies, a shared
condition builder, a versioned workflow engine with transactional execution, and multi-clock timers.
Getting their design wrong is expensive to fix after the first migration. The platform is also
multi-tenant, on-premises and bilingual, and each of those is a schema decision, not a feature.
These ten documents fix those decisions in writing, give the acceptance team a register to test
against, and give the Bank the supplier evidence that sections 17 to 20 demand.

## Order and dependencies

```mermaid
flowchart TD
  D1[01 Traceability register] --> D3
  D2[02 Architecture decision records] --> D3[03 Domain and record model]
  D2 --> D4[04 Multi-tenancy and isolation]
  D3 --> D4
  D3 --> D5[05 Access policy engine]
  D4 --> D5
  D5 --> D6[06 Workflow and execution]
  D3 --> D7[07 Timers and calendar]
  D5 --> D8[08 Intake and channels]
  D4 --> D9[09 Integration catalogue]
  D2 --> D10[10 Deployment and operations]
  D6 --> CODE((First migration and code))
  D7 --> CODE
  D5 --> CODE
```

Documents 01 to 05 must be approved before the first migration. Documents 06 and 07 must be approved
before the workflow and case modules start. Documents 08 to 10 are drafted when their modules enter
development and completed before the Annex A demonstration.

## Summary table

| # | Document | Path | Spec sections | Blocks | Reviewers (section 21 roles) |
|---|---|---|---|---|---|
| 01 | Traceability register | `requirements/traceability.md` | all | everything | Acceptance lead |
| 02 | Architecture decision records | `adr/0001` to `adr/0010` | 11, 17, 24 | 03, 04, 10 | IT and security |
| 03 | Domain and record model | `design/01-domain-model.md` | 22, 07, 13, 15 | 04, 05, 07 | Oversight heads, Acceptance lead |
| 04 | Multi-tenancy and isolation | `design/02-multi-tenancy.md` | 24, 17, 09 | 05, 09 | IT and security, Legal and privacy |
| 05 | Access policy engine | `design/03-access-policy-engine.md` | 08, 09, 10 | 06, 08, code | Oversight heads, IT and security |
| 06 | Workflow and execution | `design/04-workflow-execution.md` | 11, 12 | code | Service owners |
| 07 | Timers and calendar | `design/05-timers-calendar.md` | 06 | code | Service owners |
| 08 | Intake and channels | `design/06-intake-channels.md` | 01, 02, 03, 05, 23 | phase 2 | Intake lead, Legal and privacy |
| 09 | Integration catalogue | `integration/README.md` and one file per adapter | 17, 24 | phase 2 | IT and security |
| 10 | Deployment and operations | `ops/README.md` and procedures | 17, 18, 19, 20 | Annex A demo | IT and security, Sponsor |

Each document below has a **Done when** list. A document is not approved until every item holds and
the named reviewers have signed it in its decisions log.

## 01 Traceability register

**Answers:** Where is every requirement in its life, who tests it, and which design covers it.

**Content.** One row per requirement, generated from the spec and then maintained by hand through
`/trace`. Columns: ID, Scope (B, P, X), Section, Label, Phase, Track, Design doc, Status, Test, Notes.
Phases follow the mapping in `STATUS.md`. Status moves through open, designed, in-progress,
implemented, tested, accepted, or deferred with a reason. Supplier obligations in section 19 and
the Annex A rows in section 20 are included with phase `supplier` so the evidence register the
EOI asks for lives in the same table.

**Covers:** all 122 IDs plus the nine Annex A checks in section 20.

**Done when**

- Every ID in `requirements.md` has exactly one row and a phase.
- Section 20 Annex A rows map to their requirement ranges (for example row 3 Timer to SLA-01 to SLA-03).
- Every B requirement is in phase 0 or 1.
- The acceptance lead has agreed the status vocabulary.

## 02 Architecture decision records

**Answers:** Why the platform is shaped the way it is, so nobody reopens settled questions without a reason.

**Content.** Ten short records, one decision each, using `templates/adr.md`. The decisions were taken on 2026-12-26 and 2026-12-27 and are summarised in `DECISIONS.md`; the records give context, alternatives and consequences.

1. **0001 Modular monolith over PostgreSQL.** Driven by RUN-01 (state, data, audit and pending actions commit together) and OPS-01 (on-premises, documented components). Alternatives: microservices, a BPM product.
2. **0002 TypeScript end to end.** Driven by WFL-05 (one typed condition builder shared by browser and server) and POL-05 (policies compile to query predicates). Alternative: Python.
3. **0003 PostgreSQL as the single system of record with append-only history tables.** Driven by REP-02, REP-03, OPS-04 and OPS-05.
4. **0004 Tenant model.** Tenants are unrelated organizations. One database, a tenant column on every table, Postgres row-level security as a second lock behind the application filter, per-tenant encryption keys for attachments. Institutions that respond to a tenant's complaints (CAS-04) are parties inside the tenant, not tenants. A platform operator role provisions tenants and is denied tenant data. Isolated installations are separate deployments of the same stack. Alternatives: schema per tenant, database per tenant.
5. **0005 Container deployment, cloud-free.** Containers on customer-controlled hosts, MinIO for attachments, Redis for queues, no undisclosed external calls. Driven by OPS-01, OPS-02, SUP-04.
6. **0006 shadcn/ui with Tailwind and logical CSS for RTL.** Driven by NFR-04. Alternatives: Ant Design 5, Mantine.
7. **0007 REST with OpenAPI generated from the controllers, zod validation, typed client for the web applications.** Driven by OPS-03, OPS-06, section 10 (fixtures through the API). Alternatives: GraphQL, tRPC.
8. **0008 Separate public application for external and anonymous intake.** No analytics, no shared session, restricted API surface. Driven by ANO-02, ANO-04. Alternative: routes inside the staff application.
9. **0009 Markdown as the spec's source of truth.** Permanent IDs, withdrawn rather than deleted, changelog, Word archived. Driven by the need to co-edit the spec in pull requests.
10. **0010 Test stack.** Vitest, Testcontainers for Postgres, Redis and MinIO, Playwright for UI acceptance. Driven by section 10 (API and UI), RUN-01, SLA-06.

**Done when**

- Each record states one decision, at least two alternatives and the requirement IDs that drove it.
- `CLAUDE.md` "Decisions already made" and `DECISIONS.md` match the accepted records.
- IT and security of the first customer have reviewed 0003 to 0005 when that customer exists; until then the user signs them.

## 03 Domain and record model

**Answers:** What the records are, how they are identified, who owns each one, and what a link between two records means.

**Content.** Section 22 expanded into a model with an entity diagram. Entities: Tenant, Organization
unit, Communication, Intake, Case and its subtypes (complaint, investigation, advisory matter,
protection request, audit engagement), Party and Role, Allegation, Exhibit, Finding, Recommendation
and Action, Workflow instance, Clock, Task, Audit event. For each: identifier scheme, ownership rule
(one accountable owner at a time), lifecycle states from CAS-01, versioning, and the links it may
have. The link rules from section 22 become explicit: a link records why two items are connected
and conveys no access and no closure (CAS-03). Receipts, complaints and specialist cases have
distinct identifier series (INT-04).

**Covers:** section 22 in full; CAS-01, CAS-03, INT-04, ORG-01, ORG-06, INV-02, INV-04, AUD-03, AUD-04, ETH-04.

**Done when**

- The two trace-back scenarios in the section 22 acceptance check (remedy to receipt, audit action to engagement) can be walked on the diagram.
- Every entity has a tenant column, an identifier series and an owner rule.
- Oversight heads confirm the case subtypes and the ownership rule for linked matters.

## 04 Multi-tenancy and isolation

**Answers:** How two organizations on the same installation can never see, infer or affect each other's data, credentials, queues or AI traffic.

**Content.** Resolution of tenant from authenticated context (AIG-04), the tenant column and
row-level security policy on every table, tenant-prefixed object storage paths, per-tenant queue
names and worker isolation, per-tenant credential storage and rotation, per-tenant retrieval
indexes and caches, log and audit partitioning, per-tenant configuration (calendars, taxonomies,
policies, templates, AI gateway). Cross-tenant operations that are allowed, such as bank-to-bank
referrals in CAS-04, and how they move only approved extracts. Per-tenant export and deletion for
OPS-05 and OPS-07. The test plan reproduces the section 24 acceptance check (tenant A disabled,
B and C with different gateways) at the data layer, not only for AI.

**Covers:** AIG-04, AIG-01, AIG-02, CAS-04, OPS-02, OPS-05, OPS-07, RTE-06, POL-05 (no inference across tenants).

**Done when**

- A checklist exists that every new table, queue, bucket path, cache key and credential must pass.
- ADR 0004 (shared database, tenant column, row-level security, per-tenant attachment keys) is reflected in concrete migration conventions and a row-level security policy template.
- The platform operator role is specified with its denial of tenant data.
- Legal and privacy confirm what may cross a tenant boundary in a referral.

## 05 Access policy engine

**Answers:** For any user, action and record, how the platform finds a valid grant, and how it proves that lists, counts, exports and direct URLs obey the same decision.

**Content.** The typed condition tree from POL-01 and its reuse contract from WFL-05. The decision
order from POL-02: active identity or channel capability, mandatory restrictions, explicit denials,
grants, deny by default, with the rule that missing or invalid data never produces a grant.
Compilation of a policy to a query predicate so lists, counts, search and exports are filtered in
the database (POL-05), plus field masking at serialization (POL-04). Group model: nested groups at
arbitrary depth, inherited or isolated membership, cycle rejection, every membership path visible
(IAM-02, IAM-03). Directory synchronization and dynamic membership with fail-closed on stale data
(IAM-04). Delegation with scope, approver and expiry, re-checked on each request (IAM-05).
Separation of duties (IAM-06). Protected records restricted to named members with conflicted
users excluded even as supervisors (POL-03). Simulation, explanation and emergency access
(POL-06). Policy versioning and publication with approval. Decision logging for REP-03.

**Test plan.** The section 10 fixtures T1 to T7 become named automated tests run through both the
API and the UI, plus the section 08 and 09 acceptance checks (membership removed during a session,
regional fraud grant versus domestic edit grant).

**Covers:** IAM-01 to IAM-06, POL-01 to POL-06, section 10 fixtures, WFL-05 (the shared condition builder), REP-03 (decision logging).

**Done when**

- Each of T1 to T7 has a named test with setup data, request and expected decision, for API and UI.
- The predicate compilation is specified for every operator in POL-01, including hierarchical membership and field-to-user comparison.
- The document states how an expired delegation or removed membership takes effect on an already open session and an existing direct link.
- Oversight heads confirm the protected-record model and the supervisor visibility rule.

## 06 Workflow and execution

**Answers:** How configurable states and transitions run without losing a decision, sending a duplicate, or leaving a user unsure whether an action happened.

**Content.** Definition model (WFL-01): states, transitions, deadlines, mandatory comments, required
fields, actors, conditions, actions. Binding of workflows to office, case type and category by
ordered rules with an owned exception queue (WFL-02). Transition validation including optimistic
version check and separation of duties (WFL-03). Human tasks with claim, delegation, sequential
approvals and return for correction (WFL-04). Publication lifecycle: draft, test, independent
approval, publish, retire, rollback, and pinning of running instances to a version with explicit
state mapping for migration (WFL-06). Execution: single transaction for state, data, audit and
outbox rows (RUN-01); outbox dispatch with stable execution IDs, retry limits, uncertain-outcome
reconciliation and operator visibility (RUN-02); full history with replay of failed actions
without repeating the transition (RUN-03).

**Test plan.** The section 11 acceptance check (version 1 and version 2 running side by side,
blocked migration) and the four section 12 steps (missing finding, valid submission with a
competing request, mail unavailable, returned report).

**Covers:** WFL-01 to WFL-06, RUN-01 to RUN-03, CAS-05, CAS-06, WFL-05 (consumer of the shared condition builder).

**Done when**

- The outbox table, dispatcher and reconciliation states are specified with their invariants.
- The concurrency control that prevents two approvals from both succeeding is named and tested.
- Service owners confirm the approval and return-for-correction patterns match their practice.

## 07 Timers and calendar

**Answers:** How a deadline is computed, paused, resumed, escalated and reconstructed after an outage, and why every change to it is explainable.

**Content.** Policy model by type, priority and office with configurable start event (SLA-01).
Working calendar with Bank hours, weekends, holidays and time zone, versioned (SLA-02). Pause and
resume with reason, actor and preserved original deadline (SLA-03). Threshold warnings and
successive escalation with recorded recipients (SLA-04). Independent clocks for acknowledgement,
resolution, stage, referral and action, with carry-over or restart rules on transfer and reopening
(SLA-05). Reconstruction after outage, ordered processing of missed events and deduplicated
notifications under job replay (SLA-06). The compliance calculation from section 16 is specified
here so reporting and timers agree on the denominator.

**Test plan.** The section 06 worked example (09:00 to 17:00 weekdays, Monday holiday, eight working
hours from Friday 15:00, pause Tuesday 10:00 to 12:00, warning Tuesday 15:00, expiry Tuesday 17:00,
same result after restart during the pause) and the section 16 seed of ten deadlines giving 70 percent.

**Covers:** SLA-01 to SLA-06, REP-01 and REP-04 measures that depend on clocks, RTE-03 and DET-04 (elapsed time preserved on reassignment).

**Done when**

- The worked example is written as a unit test with exact timestamps.
- The scheduler design states how replayed jobs are idempotent.
- Service owners approve calendars, pause reasons and escalation paths, or the open decision is recorded.

## 08 Intake and channels

**Answers:** How a report enters once from any channel, keeps its origin protected, and always has an accountable next step.

**Content.** Channel configuration binding form, mailbox or endpoint to language, identity modes,
screening team, receipt template and timer policy (INT-02). Internal portal, external forms,
assisted and proactive intake with distinct roles for reporter, representative and registering
officer (INT-01, INT-03, INT-05). Intake decisions and receipt IDs (INT-04). Email ingestion:
original preservation, mailbox restriction and quarantine, thread matching by trusted identifiers
with uncertain matches sent to restricted review, deduplication and bounce handling, conversation
history, outgoing controls, split and link across matters (COM-01 to COM-06). Anonymous and
confidential reporting: identity modes, reference plus secret mailbox with no logging of the
secret, loss and abuse handling, privacy review of logs and tracking, identity separation and
authorized reveal, safe redacted copies (ANO-01 to ANO-06). Deterministic routing without AI:
trusted inputs only, safety before assignment, ordered rule evaluation, reclassification that
preserves elapsed time (DET-01 to DET-04, RTE-01 to RTE-07). Screening and safe consolidation
(ORG-05, ORG-06).

**Test plan.** Acceptance checks of sections 01, 02, 03, 05 and 23.

**Covers:** INT-01 to INT-05, COM-01 to COM-06, ANO-01 to ANO-06, RTE-01 to RTE-07, DET-01 to DET-04, ORG-05, ORG-06. INT-06 is noted as optional and deferred to phase 6.

**Done when**

- The anonymous secret handling is specified end to end: generation, hashing, verification, rotation, rate limiting, and what is never logged.
- Thread matching states exactly which identifiers are trusted and what happens on a forged subject reference.
- Intake lead confirms eligible external reporters, mailbox ownership and languages, or the open decision is recorded.
- Legal and privacy confirm the anonymous logging and retention rules.

## 09 Integration catalogue

**Answers:** Every external system the platform talks to, through what interface, owned by whom, tested how, and what happens when it is unavailable.

**Content.** One adapter interface per category and one file per concrete adapter: directory
(Active Directory over LDAP, SCIM if offered), single sign-on (SAML and OIDC against ADFS or
another identity provider), mail ingestion (IMAP, Exchange Web Services, Microsoft Graph), mail
sending (SMTP, Graph), SMS gateways, bank-to-bank exchange, AI gateway (OpenAI-compatible chat
completions through LiteLLM Proxy or equivalent). For each: configuration per tenant, credential
storage, scope restrictions, health checks, documented degraded behavior when disconnected,
dependency and technical owner record, and the interface test that proves it (OPS-03). The AI
gateway section covers default off, runtime disable with cancellation of queued work, model
approval by purpose and data classification, budgets and approved fallback only (AIG-01 to AIG-06).

**Covers:** OPS-03, OPS-06, IAM-04 (directory synchronization), COM-01 (mailbox accounts), SLA-04 and RTE-02 (notification delivery), AIG-01 to AIG-06, AID-05.

**Done when**

- Every adapter has a declared external connection entry for the OPS-01 dependency list.
- Each adapter has a documented degraded mode matching the section 17 acceptance check.
- IT and security name a system and interface owner for each integration, or the open decision is recorded.

## 10 Deployment and operations

**Answers:** How the Bank installs, sizes, secures, backs up, restores, retains, exports and exits the platform within its own environment.

**Content.** Topology and components, sizing by users and volume, high availability and failure
points, network flows, and the complete list of external connections and vendor dependencies
(OPS-01). Encryption in transit and at rest, role separation, handover of administrative accounts,
licenses and configuration, prohibition of unauthorized supplier access (OPS-02). Backup scope
including configuration, workflows, histories and timers; recovery time and recovery point
objectives; the isolated restore exercise and its reconciliation of case states, deadlines,
permissions and pending actions (OPS-04, NFR-03). Full export in documented formats with schema,
relationship mapping and reconciliation counts, and the exit and handover procedure (OPS-05).
Privileged access, credential storage, support sessions, monitoring, correlation IDs (OPS-06).
Retention by record type with preservation holds and recorded disposition (OPS-07). Acceptance
targets and the test approach for response time, availability, scale and release quality (NFR-01
to NFR-06). The supplier evidence register for section 19 and the Annex A coverage table from
section 20, cross-referenced to the traceability register.

**Covers:** OPS-01 to OPS-07, NFR-01 to NFR-06, SUP-01 to SUP-06, section 20 Annex A rows.

**Done when**

- The restore exercise in the section 17 acceptance check (paused complaint, active hold, pending message) is written as a runbook with expected reconciliation output.
- Every external connection declared in document 09 appears in the dependency list.
- Workload profile and thresholds for NFR-01 to NFR-03 are either approved by IT and security or recorded as open acceptance decisions, as section 18 requires.
- Sponsor and IT and security sign the evidence register format.

## Requirements not owned by these ten documents

The specialist modules in sections 13 (investigations and evidence), 14 (ethics and protection) and
15 (audit, inspection and follow-up), and the extraction and drafting features in section 25, get
their own design documents when phases 4 and 6 start. Until then their IDs sit in the register as
`open` with the phase assigned. Reporting measures in REP-04 and REP-05 are specified in a phase 5
design document; REP-01 and REP-02 are covered by documents 07 and 03 respectively.

## Maintenance

- Documents live in Markdown next to the code and change by pull request.
- A change to the spec is a pull request on `requirements/requirements.md` that keeps IDs permanent, adds a changelog line, then updates the register, then the affected design documents, in that order.
- Each document carries a decisions log. Approval is a dated entry by the named reviewer.
- The `spec-reviewer` agent is run on every design document before it is marked Reviewed.
